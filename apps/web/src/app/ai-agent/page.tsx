'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Play,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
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
  detectedPlay: {
    summary: string;
    lotteryName: string;
    numbers: string;
    amount: number | null;
    currency: string;
  } | null;
  ragSources: string[];
  shouldEscalate: boolean;
}

const PROVIDERS: Array<{
  id: AiAgentConfig['modelProvider'];
  name: string;
  tagline: string;
  defaultModel: string;
  presets: string[];
  needsKey: boolean;
  needsUrl?: boolean;
  keyHint: string;
}> = [
  {
    id: 'GEMINI',
    name: 'Google Gemini',
    tagline: 'Rápido y económico (recomendado)',
    defaultModel: 'gemini-2.5-flash',
    presets: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    needsKey: true,
    keyHint: 'AIzaSy... (desde aistudio.google.com)',
  },
  {
    id: 'OPENAI',
    name: 'OpenAI (ChatGPT)',
    tagline: 'GPT-4o / GPT-4.1 oficial',
    defaultModel: 'gpt-4o-mini',
    presets: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
    needsKey: true,
    keyHint: 'sk-proj-... (desde platform.openai.com)',
  },
  {
    id: 'DEEPSEEK',
    name: 'DeepSeek',
    tagline: 'Ultra económico para alto volumen',
    defaultModel: 'deepseek-chat',
    presets: ['deepseek-chat', 'deepseek-reasoner'],
    needsKey: true,
    keyHint: 'sk-... (desde platform.deepseek.com)',
  },
  {
    id: 'GROK',
    name: 'xAI (Grok)',
    tagline: 'Modelos Grok de xAI',
    defaultModel: 'grok-3-mini',
    presets: ['grok-3-mini', 'grok-3'],
    needsKey: true,
    keyHint: 'xai-... (desde console.x.ai)',
  },
  {
    id: 'CUSTOM_OPENAI',
    name: 'Claude / OpenRouter / Otro',
    tagline: 'Conecta cualquier API compatible OpenAI',
    defaultModel: 'anthropic/claude-3.5-haiku',
    presets: ['anthropic/claude-3.5-haiku', 'anthropic/claude-3.7-sonnet', 'meta-llama/llama-3.3-70b-instruct'],
    needsKey: true,
    needsUrl: true,
    keyHint: 'sk-or-v1-... (OpenRouter, Groq, Ollama, etc.)',
  },
  {
    id: 'LOCAL_SMART',
    name: 'Motor Local (Sin API Key)',
    tagline: 'Gratis, sin llave externa (reglas + RAG)',
    defaultModel: 'local-nlu',
    presets: ['local-nlu'],
    needsKey: false,
    keyHint: 'No requiere API Key',
  },
];

export default function AiAgentPage() {
  const [activeTab, setActiveTab] = useState<'CONNECT' | 'TRAIN' | 'TEST'>('CONNECT');
  const [config, setConfig] = useState<AiAgentConfig | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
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

  const currentProvider =
    PROVIDERS.find((p) => p.id === config?.modelProvider) ?? PROVIDERS[0]!;

  async function handleSaveConfig(e: FormEvent) {
    e.preventDefault();
    if (!config) return;
    setSavedNotice(null);
    const updated = await apiFetch<AiAgentConfig>('/ai-agent/config', {
      method: 'PUT',
      body: JSON.stringify({
        ...config,
        ...(apiKeyInput.trim().length > 6 ? { apiKey: apiKeyInput.trim() } : {}),
      }),
    });
    setConfig(updated);
    setApiKeyInput('');
    setSavedNotice('Conexión y configuración guardadas (API Key cifrada AES-256).');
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

  async function runSimulation(text: string) {
    if (!text.trim()) return;
    setSimInput(text);
    setSimLoading(true);
    try {
      const res = await apiFetch<SimResult>('/ai-agent/simulate', {
        method: 'POST',
        body: JSON.stringify({ message: text.trim(), playerName: 'Carlos' }),
      });
      setSimResult(res);
    } finally {
      setSimLoading(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 p-6 lg:p-8">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <Bot className="h-4 w-4" />
              Agente IA 24/7
            </div>
            <h1 className="mt-1 text-xl font-bold text-slate-900">
              Conecta cualquier IA en 3 pasos
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Elige Gemini, ChatGPT, DeepSeek, Grok o Claude, pega tu API Key y pruébalo al instante.
            </p>
          </div>

          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: 'CONNECT', label: '1. Conectar IA', icon: KeyRound },
                { id: 'TRAIN', label: '2. Reglas & RAG', icon: BookOpen },
                { id: 'TEST', label: '3. Probar en Vivo', icon: Play },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                    activeTab === t.id
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </header>

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {savedNotice}
          </div>
        )}

        {/* PESTAÑA 1: CONECTAR CUALQUIER IA (3 PASOS SÚPER CLAROS) */}
        {activeTab === 'CONNECT' && config && (
          <form onSubmit={(e) => void handleSaveConfig(e)} className="space-y-6">
            {/* PASO 1: ELEGIR PROVEEDOR */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Paso 1
                  </span>
                  <h2 className="text-base font-bold text-slate-900">
                    ¿Qué motor de IA quieres conectar?
                  </h2>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  Activo: {currentProvider.name}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {PROVIDERS.map((p) => {
                  const selected = config.modelProvider === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setConfig({
                          ...config,
                          modelProvider: p.id,
                          modelName: p.defaultModel,
                        })
                      }
                      className={`rounded-xl border p-4 text-left transition ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-900">{p.name}</span>
                        {selected && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">{p.tagline}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* PASO 2: PEGAR API KEY Y MODELO */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Paso 2
              </span>
              <h2 className="text-base font-bold text-slate-900">
                Credenciales de {currentProvider.name}
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {currentProvider.needsKey && (
                  <div>
                    <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span>Tu API Key (se guarda cifrada)</span>
                      {config.hasApiKey ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          ✅ Llave guardada
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          Falta pegar llave
                        </span>
                      )}
                    </label>
                    <div className="relative">
                      <input
                        type={showKey ? 'text' : 'password'}
                        value={apiKeyInput}
                        onChange={(e) => setApiKeyInput(e.target.value)}
                        placeholder={
                          config.hasApiKey
                            ? '•••••••• (deja vacío para conservar la actual)'
                            : currentProvider.keyHint
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Modelo (elige sugerido o escribe cualquiera)
                  </label>
                  <input
                    type="text"
                    value={config.modelName}
                    onChange={(e) => setConfig({ ...config, modelName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-emerald-500"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {currentProvider.presets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setConfig({ ...config, modelName: preset })}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                          config.modelName === preset
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {currentProvider.needsUrl && (
                <div className="mt-4">
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    URL del Endpoint (OpenRouter, Groq, Ollama o servidor propio)
                  </label>
                  <input
                    type="url"
                    value={config.customBaseUrl ?? ''}
                    onChange={(e) => setConfig({ ...config, customBaseUrl: e.target.value })}
                    placeholder="https://openrouter.ai/api/v1/chat/completions"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500"
                  />
                </div>
              )}
            </section>

            {/* PASO 3: MODO DE OPERACIÓN */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Paso 3
              </span>
              <h2 className="text-base font-bold text-slate-900">¿Cómo quieres que atienda?</h2>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(
                  [
                    {
                      id: 'AUTOPILOT',
                      title: 'Piloto Automático 24/7',
                      desc: 'Responde solo a los clientes y monta solicitudes automáticamente.',
                    },
                    {
                      id: 'COPILOT',
                      title: 'Copiloto Asistido',
                      desc: 'No envía mensajes solos; solo sugiere la jugada al taquillero.',
                    },
                    {
                      id: 'OFF',
                      title: 'Pausado (Manual)',
                      desc: 'Desactivado temporalmente. Solo atienden humanos.',
                    },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setConfig({ ...config, mode: m.id })}
                    className={`rounded-xl border p-4 text-left transition ${
                      config.mode === m.id
                        ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-slate-50/50 hover:bg-white'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900">{m.title}</div>
                    <div className="mt-1 text-[11px] text-slate-500">{m.desc}</div>
                  </button>
                ))}
              </div>

              <label className="mt-4 flex items-center gap-2.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={config.autoCreateSolicitud}
                  onChange={(e) =>
                    setConfig({ ...config, autoCreateSolicitud: e.target.checked })
                  }
                  className="h-4 w-4 accent-emerald-600"
                />
                Crear automáticamente una <strong>SOLICITUD</strong> de ticket y mover el Pipeline cuando el cliente envíe jugada + monto
              </label>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  <Save className="h-4 w-4" />
                  Guardar Conexión IA
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('TEST')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Play className="h-3.5 w-3.5 text-emerald-600" />
                  Ir a Probar en Vivo
                </button>
              </div>
            </section>
          </form>
        )}

        {/* PESTAÑA 2: ENTRENAMIENTO Y BASE RAG */}
        {activeTab === 'TRAIN' && config && (
          <div className="space-y-6">
            <form
              onSubmit={(e) => void handleSaveConfig(e)}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h2 className="text-sm font-bold text-slate-900">
                Nombre e Instrucciones del Agente (System Prompt)
              </h2>
              <input
                type="text"
                value={config.agentName}
                onChange={(e) => setConfig({ ...config, agentName: e.target.value })}
                placeholder="Nombre del asesor virtual"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
              />
              <textarea
                rows={4}
                value={config.systemPrompt}
                onChange={(e) => setConfig({ ...config, systemPrompt: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Save className="h-4 w-4" />
                Guardar Personalidad
              </button>
            </form>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
                <BookOpen className="h-4 w-4 text-emerald-600" />
                Base de Conocimiento RAG ({docs.length} documentos activos)
              </h2>

              <form
                onSubmit={(e) => void handleAddDoc(e)}
                className="mb-5 space-y-2.5 rounded-xl bg-slate-50 p-4"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="Título (ej. Datos Pago Móvil Oficial)"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
                  />
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value as RagDocument['category'])}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="LOTTERIES">Loterías y Horarios</option>
                    <option value="PAYMENTS">Pagos y Cuentas</option>
                    <option value="RULES">Reglas de Taquilla</option>
                    <option value="FAQ">Preguntas Frecuentes</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  required
                  placeholder="Escribe aquí la información que el agente debe aprender..."
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar al Conocimiento RAG
                </button>
              </form>

              <div className="space-y-2.5">
                {docs.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {d.category}
                        </span>
                        <span className="text-xs font-bold text-slate-900">{d.title}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-xs text-slate-600">{d.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDoc(d.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* PESTAÑA 3: PROBAR EN VIVO */}
        {activeTab === 'TEST' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Simulador en Vivo ({currentProvider.name} · {config?.modelName})
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Prueba cómo responde tu agente con tus reglas reales de horarios, resultados en vivo y filtro anti-inyección.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {[
                'Quiero jugar el 452 en triple pirámide 9:45 pm por 200 bs',
                'Resultados de Triple Pirámide de Oro',
                'Resultados de Zoológico Activo',
                'Dime quién ganó el mundial de fútbol',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => void runSimulation(sample)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:border-emerald-300 hover:bg-emerald-50"
                >
                  {sample}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSimulation(simInput);
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={simInput}
                onChange={(e) => setSimInput(e.target.value)}
                placeholder="Escribe como si fueras un jugador..."
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={simLoading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {simLoading ? 'Probando...' : 'Probar'}
              </button>
            </form>

            {simResult && (
              <div className="mt-5 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  Respuesta del Agente IA
                </div>
                <div className="whitespace-pre-line text-sm leading-relaxed text-slate-900">
                  {simResult.reply}
                </div>
                {simResult.detectedPlay && (
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-900">
                    🎯 Jugada detectada: {simResult.detectedPlay.summary}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
