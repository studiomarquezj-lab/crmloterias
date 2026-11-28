'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { BookOpen, Bot, Plus, Save, Send, Sparkles, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { apiFetch } from '../../lib/api';

interface AiAgentConfig {
  mode: 'AUTOPILOT' | 'COPILOT' | 'OFF';
  agentName: string;
  systemPrompt: string;
  modelProvider: 'GEMINI' | 'OPENAI' | 'DEEPSEEK' | 'GROK' | 'CUSTOM_OPENAI' | 'LOCAL_SMART';
  modelName: string;
  customBaseUrl?: string;
  hasApiKey?: boolean;
  autoCreateSolicitud: boolean;
}

interface RagDocument {
  id: string;
  title: string;
  category: 'LOTTERIES' | 'PAYMENTS' | 'RULES' | 'FAQ';
  content: string;
  enabled: boolean;
  updatedAt: string;
}

interface SimResult {
  reply: string;
  detectedPlay: { summary: string; lotteryName: string; numbers: string; amount: number | null; currency: string } | null;
  ragSources: string[];
  shouldEscalate: boolean;
}

export default function AiAgentPage() {
  const [config, setConfig] = useState<AiAgentConfig | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [docs, setDocs] = useState<RagDocument[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Nuevo documento RAG
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<RagDocument['category']>('RULES');
  const [docContent, setDocContent] = useState('');

  // Simulador en vivo
  const [simInput, setSimInput] = useState('Quiero jugar el 452 en triple pirámide por 200 bs');
  const [simResult, setSimResult] = useState<SimResult | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  useEffect(() => {
    async function load() {
      const [cfg, rag] = await Promise.all([
        apiFetch<AiAgentConfig>('/ai-agent/config'),
        apiFetch<RagDocument[]>('/ai-agent/knowledge'),
      ]);
      setConfig(cfg);
      setDocs(rag);
    }
    void load();
  }, []);

  async function handleSaveConfig(e: FormEvent) {
    e.preventDefault();
    if (!config) return;
    const updated = await apiFetch<AiAgentConfig>('/ai-agent/config', {
      method: 'PUT',
      body: JSON.stringify({
        ...config,
        ...(apiKeyInput.trim().length > 8 ? { apiKey: apiKeyInput.trim() } : {}),
      }),
    });
    setConfig(updated);
    setApiKeyInput('');
    setSavedNotice('Configuración y API Key cifrada guardadas.');
  }

  async function handleAddDoc(e: FormEvent) {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    const updated = await apiFetch<RagDocument[]>('/ai-agent/knowledge', {
      method: 'POST',
      body: JSON.stringify({
        title: docTitle.trim(),
        category: docCategory,
        content: docContent.trim(),
      }),
    });
    setDocs(updated);
    setDocTitle('');
    setDocContent('');
  }

  async function handleDeleteDoc(id: string) {
    const updated = await apiFetch<RagDocument[]>(`/ai-agent/knowledge/${id}`, {
      method: 'DELETE',
    });
    setDocs(updated);
  }

  async function handleSimulate(e: FormEvent) {
    e.preventDefault();
    if (!simInput.trim()) return;
    setSimLoading(true);
    try {
      const res = await apiFetch<SimResult>('/ai-agent/simulate', {
        method: 'POST',
        body: JSON.stringify({ message: simInput.trim(), playerName: 'Carlos' }),
      });
      setSimResult(res);
    } finally {
      setSimLoading(false);
    }
  }

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 lg:p-8">
        <header className="mb-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-betf4-blue">
            <Bot className="h-4 w-4" />
            Atención Omnicanal 24/7
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-betf4-navy">
            Agente IA, Entrenamiento y Base RAG
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Entrena a tu agente para responder como un asesor humano, entender jugadas naturales y crear solicitudes automáticamente.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Columna 1 y 2: Configuración + RAG */}
          <div className="space-y-6 xl:col-span-2">
            {config && (
              <form
                onSubmit={(e) => void handleSaveConfig(e)}
                className="space-y-4 rounded-2xl border border-betf4-border bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-betf4-navy">Modo y Personalidad del Agente</h2>
                  {savedNotice && (
                    <span className="rounded-full bg-betf4-surfaceAlt px-3 py-1 text-xs font-semibold text-betf4-blue">
                      {savedNotice}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'AUTOPILOT', title: 'Piloto Automático 24/7', desc: 'Responde y monta solicitudes solo' },
                      { id: 'COPILOT', title: 'Copiloto Asistido', desc: 'Solo sugiere jugadas al humano' },
                      { id: 'OFF', title: 'Apagado', desc: 'Atención 100% manual' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setConfig({ ...config, mode: m.id })}
                      className={`rounded-xl border p-3 text-left transition ${
                        config.mode === m.id
                          ? 'border-betf4-blue bg-betf4-surfaceAlt ring-1 ring-emerald-500'
                          : 'border-betf4-border bg-slate-50 hover:bg-white'
                      }`}
                    >
                      <div className="text-xs font-bold text-betf4-navy">{m.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{m.desc}</div>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nombre del Agente
                    </label>
                    <input
                      type="text"
                      value={config.agentName}
                      onChange={(e) => setConfig({ ...config, agentName: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Proveedor LLM (Conecta cualquier API)
                    </label>
                    <select
                      value={config.modelProvider}
                      onChange={(e) => {
                        const prov = e.target.value as AiAgentConfig['modelProvider'];
                        const defaultModel =
                          prov === 'GEMINI'
                            ? 'gemini-2.5-flash'
                            : prov === 'OPENAI'
                              ? 'gpt-4o-mini'
                              : prov === 'DEEPSEEK'
                                ? 'deepseek-chat'
                                : prov === 'GROK'
                                  ? 'grok-3-mini'
                                  : prov === 'CUSTOM_OPENAI'
                                    ? 'anthropic/claude-3.5-haiku'
                                    : 'local-nlu';
                        setConfig({ ...config, modelProvider: prov, modelName: defaultModel });
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-betf4-navy outline-none"
                    >
                      <option value="GEMINI">Google Gemini</option>
                      <option value="OPENAI">OpenAI (GPT)</option>
                      <option value="DEEPSEEK">DeepSeek</option>
                      <option value="GROK">xAI Grok</option>
                      <option value="CUSTOM_OPENAI">OpenRouter / Custom OpenAI-Compatible</option>
                      <option value="LOCAL_SMART">Solo Motor Rápido Local (sin API externa)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Modelo exacto
                    </label>
                    <input
                      type="text"
                      value={config.modelName}
                      onChange={(e) => setConfig({ ...config, modelName: e.target.value })}
                      placeholder="Ej: gpt-4o-mini, deepseek-chat, grok-3-mini, gemini-2.5-flash"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                    />
                  </div>
                  <div>
                    <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span>API Key (cifrada AES-256 en Neon)</span>
                      {config.hasApiKey && (
                        <span className="text-[10px] font-bold text-betf4-blue">✅ Configurada</span>
                      )}
                    </label>
                    <input
                      type="password"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder={config.hasApiKey ? '•••••••• (dejar vacío para mantener)' : 'Pega tu API Key aquí'}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                    />
                  </div>
                </div>

                {config.modelProvider === 'CUSTOM_OPENAI' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      URL del Endpoint (OpenRouter / Ollama / vLLM)
                    </label>
                    <input
                      type="url"
                      value={config.customBaseUrl ?? ''}
                      onChange={(e) => setConfig({ ...config, customBaseUrl: e.target.value })}
                      placeholder="https://openrouter.ai/api/v1/chat/completions"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Instrucciones / Personalidad (System Prompt)
                  </label>
                  <textarea
                    rows={4}
                    value={config.systemPrompt}
                    onChange={(e) => setConfig({ ...config, systemPrompt: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={config.autoCreateSolicitud}
                    onChange={(e) =>
                      setConfig({ ...config, autoCreateSolicitud: e.target.checked })
                    }
                    className="h-4 w-4 accent-emerald-600"
                  />
                  Crear automáticamente una <strong>SOLICITUD</strong> de ticket (y mover Kanban) cuando el jugador escriba una jugada con monto
                </label>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-betf4-blue px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-betf4-blueDark"
                >
                  <Save className="h-4 w-4" />
                  Guardar configuración IA
                </button>
              </form>
            )}

            {/* Base de Conocimiento (RAG) */}
            <div className="rounded-2xl border border-betf4-border bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-betf4-blue" />
                <h2 className="text-sm font-bold text-betf4-navy">
                  Base de Conocimiento (RAG) — {docs.length} documentos activos
                </h2>
              </div>

              <form onSubmit={(e) => void handleAddDoc(e)} className="mb-5 space-y-2.5 rounded-xl bg-slate-50 p-4">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="Título (ej. Datos Pago Móvil Oficial)"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-betf4-navy outline-none sm:col-span-2"
                  />
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value as RagDocument['category'])}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-betf4-navy"
                  >
                    <option value="LOTTERIES">Loterías y Premios</option>
                    <option value="PAYMENTS">Datos de Pago</option>
                    <option value="RULES">Reglamento</option>
                    <option value="FAQ">Preguntas Frecuentes</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  required
                  placeholder="Escribe aquí el texto exacto que el Agente IA debe conocer y usar al responder..."
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-betf4-navy outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar al RAG
                </button>
              </form>

              <div className="space-y-2.5">
                {docs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-betf4-border p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-betf4-navy">{doc.title}</span>
                        <span className="rounded bg-betf4-surfaceAlt px-2 py-0.5 text-[10px] font-bold text-betf4-blue">
                          {doc.category}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{doc.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDoc(doc.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Columna 3: Simulador de Entrenamiento en Vivo */}
          <div className="flex flex-col rounded-2xl border border-betf4-border bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-betf4-blue" />
              <h2 className="text-sm font-bold text-betf4-navy">Simulador de Pruebas en Vivo</h2>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              Prueba cómo entiende jugadas naturales y responde usando tu RAG antes de atender clientes reales.
            </p>

            <form onSubmit={(e) => void handleSimulate(e)} className="space-y-2">
              <textarea
                rows={3}
                value={simInput}
                onChange={(e) => setSimInput(e.target.value)}
                placeholder="Ej: dame 5 dolares al jaguar y al comodin a las 11 en zoologico"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-betf4-navy outline-none focus:border-betf4-blue focus:bg-white"
              />
              <button
                type="submit"
                disabled={simLoading}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-betf4-blue py-2.5 text-xs font-bold text-white hover:bg-betf4-blueDark"
              >
                <Send className="h-3.5 w-3.5" />
                {simLoading ? 'Pensando...' : 'Probar Agente IA'}
              </button>
            </form>

            {simResult && (
              <div className="mt-4 space-y-3 border-t border-betf4-border pt-4">
                {simResult.detectedPlay && (
                  <div className="rounded-xl border border-betf4-border bg-betf4-surfaceAlt p-3 text-xs">
                    <div className="font-bold text-emerald-900">✨ Jugada detectada automáticamente</div>
                    <div className="mt-1 font-medium text-betf4-navy">
                      {simResult.detectedPlay.summary}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-betf4-border bg-slate-50 p-3 text-xs">
                  <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                    Respuesta del Agente IA
                  </div>
                  <div className="whitespace-pre-line leading-relaxed text-slate-800">
                    {simResult.reply}
                  </div>
                </div>

                {simResult.ragSources.length > 0 && (
                  <div className="text-[11px] text-slate-500">
                    <strong>Fuentes RAG usadas:</strong> {simResult.ragSources.join(' · ')}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
