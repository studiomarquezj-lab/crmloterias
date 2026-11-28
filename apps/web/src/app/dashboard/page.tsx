'use client';

import { useEffect, useState } from 'react';
import {
  Activity,
  MessageSquare,
  Radio,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../../components/AppShell';
import { apiFetch, formatVes } from '../../lib/api';

interface DashboardSummary {
  kpis: {
    totalContacts: number;
    linkedBetf4Contacts: number;
    openConversations: number;
    resolvedConversations: number;
    openOpportunitiesCount: number;
    openPipelineValueVes: number;
    wonOpportunitiesCount: number;
    wonValueVes: number;
    totalRecharges7dVes: number;
    totalPrizes7dVes: number;
  };
  dailySeries: Array<{ day: string; recargasVes: number; premiosVes: number }>;
  funnel: Array<{ stage: string; color: string; count: number; valueVes: number }>;
  recentActivities: Array<{
    id: string;
    type: string;
    body: string;
    contactName: string;
    authorName: string;
    createdAt: string;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await apiFetch<DashboardSummary>('/dashboard/summary');
      setData(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const kpis = data?.kpis;

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 lg:p-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-betf4-blue">
              <span className="h-2 w-2 rounded-full bg-betf4-surfaceAlt0" />
              Operación B2C Unificada · Venezuela (VES)
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-betf4-navy">
              Dashboard Ejecutivo
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Ventas de loterías, recargas/premios Betf4 y atención unificada de tus 3 canales.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-lg border border-betf4-border bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:bg-betf4-surfaceAlt hover:text-betf4-navy"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar métricas
          </button>
        </header>

        {/* Tarjetas KPI */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-betf4-border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Ventas / Recargas (7d)</span>
              <div className="rounded-lg bg-betf4-surfaceAlt p-2 text-betf4-blue">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-betf4-navy">
              {formatVes(kpis?.totalRecharges7dVes)}
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
              <span>Premios pagados:</span>
              <span className="font-semibold text-amber-600">{formatVes(kpis?.totalPrizes7dVes)}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-betf4-border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Pipeline Activo (VES)</span>
              <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-betf4-navy">
              {formatVes(kpis?.openPipelineValueVes)}
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
              <span className="font-semibold text-indigo-700">{kpis?.openOpportunitiesCount ?? 0}</span>
              <span>abiertas ·</span>
              <span className="font-semibold text-betf4-blue">{kpis?.wonOpportunitiesCount ?? 0} ganadas</span>
            </div>
          </div>

          <div className="rounded-2xl border border-betf4-border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Jugadores B2C</span>
              <div className="rounded-lg bg-sky-50 p-2 text-sky-600">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-betf4-navy">
              {kpis?.totalContacts ?? 0}
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
              <span className="font-semibold text-sky-700">{kpis?.linkedBetf4Contacts ?? 0}</span>
              <span>vinculados con ID Betf4</span>
            </div>
          </div>

          <div className="rounded-2xl border border-betf4-border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Conversaciones</span>
              <div className="rounded-lg bg-violet-50 p-2 text-violet-600">
                <MessageSquare className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-betf4-navy">
              {kpis?.openConversations ?? 0}
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
              <span>Abiertas ahora ·</span>
              <span className="font-semibold text-betf4-blue">{kpis?.resolvedConversations ?? 0}</span>
              <span>resueltas</span>
            </div>
          </div>
        </section>

        {/* Gráficas */}
        <section className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="rounded-2xl border border-betf4-border bg-white p-5 shadow-sm xl:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-betf4-navy">
                  Movimiento Betf4 — Ventas/Recargas vs. Premios (VES)
                </h2>
                <p className="text-xs text-slate-500">Últimos 7 días auditados</p>
              </div>
              <span className="rounded-full bg-betf4-surfaceAlt px-2.5 py-1 text-[11px] font-semibold text-betf4-blue ring-1 ring-emerald-200">
                Tiempo real
              </span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.dailySeries ?? []}>
                  <defs>
                    <linearGradient id="recargasLight" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0017CB" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#0017CB" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="premiosLight" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#d97706" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#d97706" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#0f172a',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="recargasVes"
                    name="Ventas / Recargas (Bs.)"
                    stroke="#0017CB"
                    strokeWidth={2.5}
                    fill="url(#recargasLight)"
                  />
                  <Area
                    type="monotone"
                    dataKey="premiosVes"
                    name="Premios (Bs.)"
                    stroke="#d97706"
                    strokeWidth={2.5}
                    fill="url(#premiosLight)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-betf4-border bg-white p-5 shadow-sm">
            <div className="mb-4">
              <h2 className="text-sm font-bold text-betf4-navy">Embudo de Ventas B2C</h2>
              <p className="text-xs text-slate-500">Jugadores por etapa actual</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.funnel ?? []} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <YAxis type="category" dataKey="stage" stroke="#475569" fontSize={11} width={115} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Jugadores" fill="#4f46e5" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Actividad reciente y Canales activos */}
        <section className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="rounded-2xl border border-betf4-border bg-white p-5 shadow-sm xl:col-span-2">
            <div className="mb-4 flex items-center gap-2">
              <Activity className="h-4 w-4 text-betf4-blue" />
              <h2 className="text-sm font-bold text-betf4-navy">Actividad Reciente</h2>
            </div>
            {data?.recentActivities && data.recentActivities.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {data.recentActivities.map((act) => (
                  <div key={act.id} className="flex items-start justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-betf4-navy">{act.contactName}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {act.type}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">{act.body}</p>
                      <span className="text-[11px] text-slate-400">Por {act.authorName}</span>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {new Date(act.createdAt).toLocaleTimeString('es-VE', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-betf4-border bg-slate-50 p-8 text-center text-xs text-slate-500">
                Todavía no hay actividad registrada. Prueba el Chat Web Oficial o registra un jugador para ver actividad en vivo.
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-betf4-border bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <Radio className="h-4 w-4 text-betf4-blue" />
              <h2 className="text-sm font-bold text-betf4-navy">Tus 3 Canales Oficiales</h2>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-betf4-border bg-betf4-surfaceAlt/60 p-3">
                <div>
                  <div className="font-bold text-betf4-navy">Chat Web Oficial (Móvil)</div>
                  <div className="text-slate-600">Ventas directas · Voz, fotos y tickets</div>
                </div>
                <span className="rounded-full bg-betf4-blue px-2.5 py-0.5 font-semibold text-white">
                  Activo
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50/60 p-3">
                <div>
                  <div className="font-bold text-betf4-navy">Telegram (Ventas)</div>
                  <div className="text-slate-600">Integrado vía Chatwoot Bot</div>
                </div>
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-semibold text-sky-800">
                  Listo VPS
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                <div>
                  <div className="font-bold text-betf4-navy">WhatsApp (Urgencias)</div>
                  <div className="text-slate-600">Solo soporte VIP sin riesgo de ban</div>
                </div>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800">
                  Listo VPS
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
