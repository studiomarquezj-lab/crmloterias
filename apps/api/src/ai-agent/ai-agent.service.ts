import { Injectable } from '@nestjs/common';
import { prisma, type Prisma } from '@crm/database';
import { decryptAes256Gcm, encryptAes256Gcm } from '@crm/security';
import { AuditService } from '../audit/audit.service';
import { CacheService } from '../common/cache.service';
import { getApiEnv } from '../common/env';
import { parseLotteryPlayFromMessage, ZOO_ANIMALS, type ParsedLotteryIntent } from './lottery-nlu';
import {
  checkPromptInjection,
  getOpenDrawsToday,
  isDrawOpenToday,
} from './prompt-guard';

export type LlmProvider = 'GEMINI' | 'OPENAI' | 'DEEPSEEK' | 'GROK' | 'CUSTOM_OPENAI' | 'LOCAL_SMART';

export interface AiAgentConfig {
  mode: 'AUTOPILOT' | 'COPILOT' | 'OFF';
  agentName: string;
  systemPrompt: string;
  modelProvider: LlmProvider;
  modelName: string;
  customBaseUrl?: string;
  escalateKeywords: string[];
  autoCreateSolicitud: boolean;
  hasApiKey?: boolean;
}

export interface RagDocument {
  id: string;
  title: string;
  category: 'LOTTERIES' | 'PAYMENTS' | 'RULES' | 'FAQ';
  content: string;
  enabled: boolean;
  updatedAt: string;
}

const AI_CONFIG_KEY = 'ai_agent_config_v1';
const AI_RAG_KEY = 'ai_agent_rag_docs_v1';
const AI_SECRET_KEY_NAME = 'LLM_API_KEY';

const DEFAULT_AI_CONFIG: AiAgentConfig = {
  mode: 'AUTOPILOT',
  agentName: 'Sofía · Taquilla Oficial',
  systemPrompt:
    'Eres Sofía, asesora oficial de Triple Pirámide de Oro (11:45 AM, 03:45 PM, 09:45 PM) y Zoológico Activo (09:00 AM a 06:00 PM). Siempre tratas al cliente con respeto usando "Sr." seguido de su nombre. Hablas natural y cordial como un humano real. Solo vendemos sorteos abiertos del mismo día (hora Caracas). Zoológico Activo tiene UNA sola modalidad oficial.',
  modelProvider: 'GEMINI',
  modelName: 'gemini-2.5-flash',
  customBaseUrl: '',
  escalateKeywords: ['reclamo', 'estafa', 'no me llego', 'hablar con humano', 'gerente'],
  autoCreateSolicitud: true,
};

const DEFAULT_RAG_DOCS: RagDocument[] = [
  {
    id: 'rag_piramide',
    title: 'Reglas y Horarios — Triple Pirámide de Oro',
    category: 'LOTTERIES',
    enabled: true,
    updatedAt: new Date().toISOString(),
    content:
      'Triple Pirámide de Oro tiene 3 sorteos diarios: 11:45 AM, 03:45 PM y 09:45 PM (hora Caracas, cierre 10 min antes). Modalidades: Triple ×600, Terminal ×60 y Zodiacal ×6.000.',
  },
  {
    id: 'rag_zoologico',
    title: 'Reglas y Horarios — Zoológico Activo',
    category: 'LOTTERIES',
    enabled: true,
    updatedAt: new Date().toISOString(),
    content:
      'Zoológico Activo tiene 75 figuras (00 Ballena, 0 Delfín, 01 al 73 con 63 Comodín y 73 Guacharaca), 10 sorteos diarios de 09:00 AM a 06:00 PM (cierre 10 min antes) y UNA sola modalidad oficial: Acierto directo ×60, Aproximación ×2 y Comodín (63) ×120.',
  },
  {
    id: 'rag_pagos',
    title: 'Medios de Pago Aceptados (Multimoneda)',
    category: 'PAYMENTS',
    enabled: true,
    updatedAt: new Date().toISOString(),
    content:
      'Aceptamos Bolívares VES (Pago Móvil y Transferencia), Dólares USD (Zelle y Binance Pay), Pesos COP (Nequi, Daviplata, Bancolombia) y Reales BRL (PIX). Toda jugada entra primero como SOLICITUD y pasa a PAGADO al confirmar el pago en banco.',
  },
];

const PROVIDER_ENDPOINTS: Record<Exclude<LlmProvider, 'GEMINI' | 'LOCAL_SMART' | 'CUSTOM_OPENAI'>, string> = {
  OPENAI: 'https://api.openai.com/v1/chat/completions',
  DEEPSEEK: 'https://api.deepseek.com/v1/chat/completions',
  GROK: 'https://api.x.ai/v1/chat/completions',
};

@Injectable()
export class AiAgentService {
  constructor(
    private readonly auditService: AuditService,
    private readonly cacheService: CacheService,
  ) {}

  private async getStoredApiKey(): Promise<string | null> {
    const secretRow = await prisma.integrationSecret.findUnique({
      where: {
        provider_keyName: {
          provider: 'BETF4',
          keyName: AI_SECRET_KEY_NAME,
        },
      },
    });
    if (secretRow) {
      const env = getApiEnv();
      return decryptAes256Gcm(
        {
          ciphertext: secretRow.encryptedValue,
          iv: secretRow.iv,
          authTag: secretRow.authTag,
        },
        env.APP_ENCRYPTION_MASTER_KEY,
      );
    }
    return process.env.LLM_API_KEY ?? process.env.GEMINI_API_KEY ?? process.env.OPENAI_API_KEY ?? null;
  }

  async getConfig(): Promise<AiAgentConfig> {
    const [def, apiKey] = await Promise.all([
      prisma.customFieldDefinition.findUnique({ where: { key: AI_CONFIG_KEY } }),
      this.getStoredApiKey(),
    ]);
    const base =
      def && def.optionsJson
        ? { ...DEFAULT_AI_CONFIG, ...(def.optionsJson as unknown as Partial<AiAgentConfig>) }
        : DEFAULT_AI_CONFIG;
    return { ...base, hasApiKey: Boolean(apiKey && apiKey.length > 8) };
  }

  async saveConfig(partial: Partial<AiAgentConfig> & { apiKey?: string }): Promise<AiAgentConfig> {
    const { apiKey, ...rest } = partial;
    const current = await this.getConfig();
    const { hasApiKey: _ignore, ...currentClean } = current;
    const next: AiAgentConfig = { ...currentClean, ...rest };

    await prisma.customFieldDefinition.upsert({
      where: { key: AI_CONFIG_KEY },
      update: { optionsJson: next as unknown as Prisma.InputJsonValue },
      create: {
        entityType: 'SYSTEM',
        key: AI_CONFIG_KEY,
        label: 'Configuración Agente IA',
        fieldType: 'JSON',
        optionsJson: next as unknown as Prisma.InputJsonValue,
      },
    });

    // Si enviaron una nueva API Key, la ciframos con AES-256-GCM en Neon
    if (apiKey && apiKey.trim().length > 8) {
      const env = getApiEnv();
      const enc = encryptAes256Gcm(apiKey.trim(), env.APP_ENCRYPTION_MASTER_KEY);
      await prisma.integrationSecret.upsert({
        where: { provider_keyName: { provider: 'BETF4', keyName: AI_SECRET_KEY_NAME } },
        update: {
          encryptedValue: enc.ciphertext,
          iv: enc.iv,
          authTag: enc.authTag,
        },
        create: {
          provider: 'BETF4',
          keyName: AI_SECRET_KEY_NAME,
          encryptedValue: enc.ciphertext,
          iv: enc.iv,
          authTag: enc.authTag,
        },
      });
    }

    return this.getConfig();
  }

  async getRagDocuments(): Promise<RagDocument[]> {
    const def = await prisma.customFieldDefinition.findUnique({ where: { key: AI_RAG_KEY } });
    if (!def || !Array.isArray(def.optionsJson)) {
      await this.saveRagDocuments(DEFAULT_RAG_DOCS);
      return DEFAULT_RAG_DOCS;
    }
    return def.optionsJson as unknown as RagDocument[];
  }

  private async saveRagDocuments(docs: RagDocument[]): Promise<RagDocument[]> {
    await prisma.customFieldDefinition.upsert({
      where: { key: AI_RAG_KEY },
      update: { optionsJson: docs as unknown as Prisma.InputJsonValue },
      create: {
        entityType: 'SYSTEM',
        key: AI_RAG_KEY,
        label: 'Base de Conocimiento RAG',
        fieldType: 'JSON',
        optionsJson: docs as unknown as Prisma.InputJsonValue,
      },
    });
    return docs;
  }

  async addRagDocument(input: {
    title: string;
    category: RagDocument['category'];
    content: string;
  }): Promise<RagDocument[]> {
    const docs = await this.getRagDocuments();
    const next: RagDocument = {
      id: `rag_${Date.now().toString(36)}`,
      title: input.title.trim(),
      category: input.category,
      content: input.content.trim(),
      enabled: true,
      updatedAt: new Date().toISOString(),
    };
    return this.saveRagDocuments([next, ...docs]);
  }

  async deleteRagDocument(id: string): Promise<RagDocument[]> {
    const docs = await this.getRagDocuments();
    return this.saveRagDocuments(docs.filter((d) => d.id !== id));
  }

  parseMessage(text: string): ParsedLotteryIntent | null {
    return parseLotteryPlayFromMessage(text);
  }

  /**
   * Consulta en vivo los resultados oficiales reales de Triple Pirámide (product_type=1)
   * y Zoológico Activo (product_type=2), cacheados 60s.
   */
  async fetchLiveResults(target: 'PIRAMIDE' | 'ZOO'): Promise<string[]> {
    const cacheKey = `live:results:${target}`;
    const cached = await this.cacheService.getJson<string[]>(cacheKey);
    if (cached) return cached;

    const productType = target === 'ZOO' ? '2' : '1';
    const url = `https://apiweb.triplepiramidedeoro.com/api/resultados?product_type=${productType}&limit=6`;
    const lines: string[] = [];

    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(4000),
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const rows = (await res.json()) as Array<Record<string, unknown>>;
        if (Array.isArray(rows)) {
          for (const row of rows.slice(0, 5)) {
            const fecha = String(row.fecha ?? '');
            const hora = String(row.hora ?? '');
            if (target === 'ZOO') {
              const num = String(row.numero ?? '').padStart(2, '0');
              const animal =
                ZOO_ANIMALS.find((a) => a.code === String(row.numero) || a.code === num)?.name ??
                String(row.animal ?? '');
              lines.push(`• ${fecha} · ${hora}: **${row.numero} ${animal}**`);
            } else {
              const resList = Array.isArray(row.resultados)
                ? (row.resultados as Array<{ sorteo?: string; numero?: string }>)
                : [];
              const summary = resList.map((r) => `${r.sorteo}: ${r.numero}`).join(' | ');
              lines.push(`• ${fecha} · ${hora}: ${summary || String(row.numero ?? '—')}`);
            }
          }
        }
      }
    } catch {
      // fallback vacío
    }

    await this.cacheService.setJson(cacheKey, lines, 60);
    return lines;
  }

  private retrieveRelevantRag(query: string, docs: RagDocument[]): RagDocument[] {
    const tokens = query
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/\W+/)
      .filter((t) => t.length >= 3);

    return docs
      .filter((d) => d.enabled)
      .map((doc) => {
        const hay = `${doc.title} ${doc.content}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        let score = 0;
        for (const tok of tokens) {
          if (hay.includes(tok)) score += 1;
        }
        return { doc, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.doc);
  }

  /**
   * Conector universal LLM: soporta Gemini, OpenAI (GPT), DeepSeek, Grok (xAI) y cualquier endpoint OpenAI-compatible.
   */
  private async callUniversalLlm(
    config: AiAgentConfig,
    apiKey: string,
    systemInstruction: string,
    userPrompt: string,
  ): Promise<string | null> {
    try {
      if (config.modelProvider === 'GEMINI') {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(12000),
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            }),
          },
        );
        if (!res.ok) return null;
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        return json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
      }

      if (config.modelProvider === 'LOCAL_SMART') return null;

      const endpoint =
        config.modelProvider === 'CUSTOM_OPENAI'
          ? config.customBaseUrl?.trim()
          : PROVIDER_ENDPOINTS[config.modelProvider];
      if (!endpoint) return null;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          model: config.modelName,
          temperature: 0.4,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return json.choices?.[0]?.message?.content?.trim() ?? null;
    } catch {
      return null;
    }
  }

  async generateReply(
    userMessage: string,
    playerName = 'Cliente',
  ): Promise<{
    reply: string;
    detectedPlay: ParsedLotteryIntent | null;
    ragSources: string[];
    shouldEscalate: boolean;
    blockedBySchedule?: boolean;
    blockedByGuardrail?: boolean;
  }> {
    const firstName = playerName.split(' ')[0] || 'Cliente';
    const honorific = `Sr. ${firstName}`;

    // 1. Guardrail Anti Prompt-Injection
    const guard = checkPromptInjection(userMessage);
    if (!guard.safe) {
      await this.auditService.record({
        action: 'ai:prompt_injection_blocked',
        resourceType: 'ai_agent',
        afterJson: { playerName, reason: guard.reason },
      });
      return {
        reply: `${honorific}, solo puedo atender consultas oficiales sobre jugadas, resultados, sorteos abiertos del día y verificación de pagos de nuestra taquilla.`,
        detectedPlay: null,
        ragSources: [],
        shouldEscalate: false,
        blockedByGuardrail: true,
      };
    }

    const [config, docs, apiKey] = await Promise.all([
      this.getConfig(),
      this.getRagDocuments(),
      this.getStoredApiKey(),
    ]);
    const lower = guard.sanitizedText.toLowerCase();
    const shouldEscalate = config.escalateKeywords.some((kw) => lower.includes(kw.toLowerCase()));

    if (shouldEscalate) {
      return {
        reply: `Entendido ${honorific}, ya mismo escalo su caso con prioridad a un supervisor humano para atenderle de inmediato.`,
        detectedPlay: null,
        ragSources: [],
        shouldEscalate: true,
      };
    }

    // 2. Consulta directa de RESULTADOS en vivo (Triple Pirámide / Zoológico Activo)
    const asksResults = /\b(resultado|resultados|salio|sali[oó]|ganador|ganadores)\b/i.test(lower);
    if (asksResults) {
      const asksZoo = /\b(zoologico|zool[oó]gico|animalito|animalitos|zoo)\b/i.test(lower);
      const asksPiramide = /\b(piramide|pir[aá]mide|triple|zodiacal|tpdo)\b/i.test(lower);

      if (asksZoo && !asksPiramide) {
        const lines = await this.fetchLiveResults('ZOO');
        const body =
          lines.length > 0
            ? `Aquí tiene los últimos resultados oficiales de **Zoológico Activo**, ${honorific}:\n${lines.join('\n')}`
            : `${honorific}, en este momento no hay nuevos resultados publicados de Zoológico Activo; puede ver el historial completo en la pestaña "Resultados".`;
        return { reply: body, detectedPlay: null, ragSources: ['API Resultados Zoológico Activo'], shouldEscalate: false };
      }

      if (asksPiramide && !asksZoo) {
        const lines = await this.fetchLiveResults('PIRAMIDE');
        const body =
          lines.length > 0
            ? `Aquí tiene los últimos resultados oficiales de **Triple Pirámide de Oro**, ${honorific}:\n${lines.join('\n')}`
            : `${honorific}, en este momento no hay nuevos resultados publicados de Triple Pirámide de Oro; puede ver el historial completo en la pestaña "Resultados".`;
        return { reply: body, detectedPlay: null, ragSources: ['API Resultados Triple Pirámide'], shouldEscalate: false };
      }

      const [pLines, zLines] = await Promise.all([
        this.fetchLiveResults('PIRAMIDE'),
        this.fetchLiveResults('ZOO'),
      ]);
      const parts: string[] = [];
      if (pLines.length > 0) parts.push(`**Triple Pirámide de Oro:**\n${pLines.slice(0, 3).join('\n')}`);
      if (zLines.length > 0) parts.push(`**Zoológico Activo:**\n${zLines.slice(0, 3).join('\n')}`);
      return {
        reply:
          parts.length > 0
            ? `Con gusto ${honorific}, aquí tiene los últimos resultados oficiales:\n\n${parts.join('\n\n')}`
            : `${honorific}, puede consultar los resultados actualizados en la pestaña "Resultados" de su panel.`,
        detectedPlay: null,
        ragSources: ['API Resultados Oficiales'],
        shouldEscalate: false,
      };
    }

    const detectedPlay = this.parseMessage(guard.sanitizedText);
    const relevantDocs = this.retrieveRelevantRag(guard.sanitizedText, docs);

    // 3. Regla estricta de horarios reales (Caracas: Pirámide 11:45 AM, 03:45 PM, 09:45 PM | Zoo 09:00 AM–06:00 PM)
    if (detectedPlay) {
      if (detectedPlay.asksForTomorrow) {
        return {
          reply: `${honorific}, solo vendemos sorteos abiertos del mismo día (no tomamos jugadas adelantadas para mañana). Con gusto le atendemos mañana desde las 7:00 AM.`,
          detectedPlay: null,
          ragSources: [],
          shouldEscalate: false,
          blockedBySchedule: true,
        };
      }

      const scheduleCheck = isDrawOpenToday(detectedPlay.lotteryName, detectedPlay.drawTime);
      if (!scheduleCheck.open) {
        const openMsg =
          scheduleCheck.openDraws.length > 0
            ? `Los sorteos que siguen abiertos hoy para ${detectedPlay.lotteryName} son: ${scheduleCheck.openDraws.join(', ')}. ¿En cuál desea montar su jugada?`
            : `Todos los sorteos de hoy para ${detectedPlay.lotteryName} ya cerraron (hora actual en Venezuela: ${scheduleCheck.caracasTime}). Solo vendemos sorteos del mismo día; le esperamos mañana desde las 7:00 AM.`;

        return {
          reply: `${honorific}, ese horario ya cerró hoy. ${openMsg}`,
          detectedPlay: null,
          ragSources: [],
          shouldEscalate: false,
          blockedBySchedule: true,
        };
      }

      // Si pidió "Siguiente sorteo", asignamos automáticamente el próximo sorteo abierto real de hoy
      if (detectedPlay.drawTime === 'Siguiente sorteo' && scheduleCheck.openDraws[0]) {
        detectedPlay.drawTime = scheduleCheck.openDraws[0];
      }
    }

    // 4. Llamada al LLM Universal configurado (Gemini / GPT / DeepSeek / Grok / OpenRouter)
    if (apiKey && config.modelProvider !== 'LOCAL_SMART') {
      const piramideOpen = getOpenDrawsToday('Triple Pirámide de Oro');
      const zooOpen = getOpenDrawsToday('Zoológico Activo');
      const ragContext = relevantDocs.map((d) => `[${d.title}]: ${d.content}`).join('\n');
      const scheduleContext = `HORA ACTUAL VENEZUELA: ${piramideOpen.caracasTime}. Sorteos abiertos HOY Triple Pirámide: ${piramideOpen.openDraws.join(', ') || 'CERRADO HOY'}. Sorteos abiertos HOY Zoológico Activo: ${zooOpen.openDraws.join(', ') || 'CERRADO HOY'}.`;
      const playContext = detectedPlay
        ? `JUGADA VÁLIDA DETECTADA: ${detectedPlay.summary} (Sorteo: ${detectedPlay.drawTime}).`
        : 'NO es una jugada (responde conversacionalmente sin inventar tickets).';

      const llmText = await this.callUniversalLlm(
        config,
        apiKey,
        `${config.systemPrompt}\n${scheduleContext}\nBASE RAG:\n${ragContext}`,
        `${playContext}\nCliente (${honorific}): "${guard.sanitizedText}"\nResponde natural y breve usando "${honorific}":`,
      );
      if (llmText) {
        return {
          reply: llmText,
          detectedPlay,
          ragSources: relevantDocs.map((d) => d.title),
          shouldEscalate: false,
        };
      }
    }

    // 5. Fallback local inteligente
    if (detectedPlay) {
      const amountLine = detectedPlay.amount
        ? `por ${detectedPlay.amount} ${detectedPlay.currency}`
        : '(indíqueme por favor el monto y la moneda: Bs, USD, COP o BRL)';
      return {
        reply: `¡Con gusto ${honorific}! Ya tengo lista su solicitud:\n• Lotería: ${detectedPlay.lotteryName}\n• Modalidad: ${detectedPlay.playMode}\n• Sorteo: ${detectedPlay.drawTime}\n• Jugada: ${detectedPlay.numbers} ${amountLine}\n\nPuede tocar "Datos para Pagar" para copiar la cuenta y enviarme la captura del comprobante para validarlo en banco y activar su ticket.`,
        detectedPlay,
        ragSources: relevantDocs.map((d) => d.title),
        shouldEscalate: false,
      };
    }

    if (relevantDocs.length > 0 && /(horario|premio|paga|pago|zelle|binance|movil|nequi|pix|regla|sorteo|minimo)/i.test(lower)) {
      return {
        reply: `¡Con gusto ${honorific}! ${relevantDocs[0]!.content} ¿Desea montar alguna jugada para los sorteos abiertos de hoy?`,
        detectedPlay: null,
        ragSources: relevantDocs.map((d) => d.title),
        shouldEscalate: false,
      };
    }

    return {
      reply: `¡Hola ${honorific}! Con gusto le atiendo en todo lo relacionado a Triple Pirámide de Oro (11:45 AM, 03:45 PM, 09:45 PM) y Zoológico Activo (09:00 AM–06:00 PM). ¿Desea ver resultados o montar una jugada para el próximo sorteo abierto?`,
      detectedPlay: null,
      ragSources: [],
      shouldEscalate: false,
    };
  }
}
