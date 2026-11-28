'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  RefreshCw,
  Send,
  Trophy,
} from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { apiFetch } from '../../lib/api';
import { formatMoney } from '../../lib/currency';

interface DailySummary {
  date: string;
  ratesToVes: { USD: number; COP: number; BRL: number };
  totals: {
    totalPaidSalesVes: number;
    totalPaidSalesUsd: number;
    totalPrizesPaidVes: number;
    netProfitVes: number;
    netProfitUsd: number;
  };
  salesByCurrency: Record<string, number>;
  salesByMethod: Record<string, { count: number; totalVes: number }>;
  salesByLottery: Record<string, { count: number; totalVes: number }>;
  ticketCounts: { SOLICITUD: number; PAGADO: number; COBRADO: number };
  paymentCounts: { PENDIENTE: number; APROBADO: number; RECHAZADO: number };
  messages: { owner: string; admin: string; accountant: string };
}

interface Recipient {
  role: 'OWNER' | 'ADMIN' | 'ACCOUNTANT';
  label: string;
  name: string;
  email: string;
  telegramChatId: string;
  whatsappPhone: string;
  enabled: boolean;
}

interface WinnerRow {
  ticketId: string;
  ticketCode: string;
  playerName: string;
  lotteryName: string;
  numbers: string;
  matchedResult: string;
  estimatedPrize: number;
  currency: string;
}

export default function ReportsPage() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [activeRoleTab, setActiveRoleTab] = useState<'owner' | 'admin' | 'accountant'>('owner');
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [scheduleTime, setScheduleTime] = useState('22:15');
  const [telegramBotToken, setTelegramBotToken] = useState('');
  const [hasBotToken, setHasBotToken] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [winners, setWinners] = useState<WinnerRow[] | null>(null);
  const [winnersMeta, setWinnersMeta] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [sum, rec] = await Promise.all([
      apiFetch<DailySummary>(`/reports/daily-summary?date=${encodeURIComponent(date)}`),
      apiFetch<{
        scheduleTimeCaracas: string;
        webhookUrl?: string;
        hasTelegramBotToken: boolean;
        recipients: Recipient[];
      }>('/reports/recipients'),
    ]);
    setSummary(sum);
    setScheduleTime(rec.scheduleTimeCaracas);
    setWebhookUrl(rec.webhookUrl ?? '');
    setHasBotToken(rec.hasTelegramBotToken);
    setRecipients(rec.recipients);
  }, [date]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleSaveRecipients(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    await apiFetch('/reports/recipients', {
      method: 'PUT',
      body: JSON.stringify({
        scheduleTimeCaracas: scheduleTime,
        telegramBotToken: telegramBotToken.trim() || undefined,
        webhookUrl: webhookUrl.trim(),
        recipients,
      }),
    });
    setTelegramBotToken('');
    setFeedback('Destinatarios y canales de envío diario guardados correctamente.');
    await loadAll();
  }

  async function handleDispatchNow() {
    setFeedback(null);
    const res = await apiFetch<{ note: string }>(`/reports/dispatch-daily?date=${encodeURIComponent(date)}`, {
      method: 'POST',
    });
    setFeedback(res.note);
  }

  async function handleCheckWinners() {
    setWinnersMeta(null);
    const res = await apiFetch<{
      liveResultsChecked: number;
      paidTicketsChecked: number;
      winners: WinnerRow[];
    }>('/reports/check-winners', { method: 'POST' });
    setWinners(res.winners);
    setWinnersMeta(
      `Revisados ${res.paidTicketsChecked} tickets pagados contra ${res.liveResultsChecked} resultados en vivo.`,
    );
  }

  async function handleDownloadCsv() {
    const token = sessionStorage.getItem('crm_access_token');
    const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
    const res = await fetch(`${apiBase}/reports/daily-csv?date=${encodeURIComponent(date)}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const csv = await res.text();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cierre-contable-${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopyMessage() {
    if (!summary) return;
    await navigator.clipboard.writeText(summary.messages[activeRoleTab]);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 p-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-betf4-border bg-white p-5 shadow-sm">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-betf4-navy">
              <BarChart3 className="h-5 w-5 text-betf4-blue" />
              Cierre Diario, Reportes y Cruce de Ganadores
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Resúmenes automáticos por rol (Dueño, Administradora y Contador/a) con conversión multimoneda y exportación CSV.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-betf4-navy"
            />
            <button
              type="button"
              onClick={() => void handleDownloadCsv()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              CSV Contable
            </button>
            <button
              type="button"
              onClick={() => void handleCheckWinners()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600"
            >
              <Trophy className="h-3.5 w-3.5" />
              Cruzar Ganadores Hoy
            </button>
            <button
              type="button"
              onClick={() => void handleDispatchNow()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-betf4-blue px-3.5 py-2 text-xs font-bold text-white hover:bg-betf4-blueDark"
            >
              <Send className="h-3.5 w-3.5" />
              Enviar Resumen Ahora
            </button>
          </div>
        </header>

        {feedback && (
          <div className="rounded-xl border border-betf4-border bg-betf4-surfaceAlt px-4 py-3 text-xs font-semibold text-betf4-navy">
            {feedback}
          </div>
        )}

        {summary && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-betf4-border bg-white p-4 shadow-sm">
                <div className="text-[11px] font-semibold text-slate-500">Ventas Confirmadas (Eq. VES)</div>
                <div className="mt-1 text-xl font-black text-betf4-blue">
                  {formatMoney(summary.totals.totalPaidSalesVes, 'VES')}
                </div>
                <div className="text-xs font-semibold text-slate-500">
                  ≈ {formatMoney(summary.totals.totalPaidSalesUsd, 'USD')}
                </div>
              </div>
              <div className="rounded-2xl border border-betf4-border bg-white p-4 shadow-sm">
                <div className="text-[11px] font-semibold text-slate-500">Premios Pagados</div>
                <div className="mt-1 text-xl font-black text-indigo-700">
                  {formatMoney(summary.totals.totalPrizesPaidVes, 'VES')}
                </div>
                <div className="text-xs text-slate-500">{summary.ticketCounts.COBRADO} tickets cobrados</div>
              </div>
              <div className="rounded-2xl border border-betf4-border bg-white p-4 shadow-sm">
                <div className="text-[11px] font-semibold text-slate-500">Utilidad Neta del Día</div>
                <div className="mt-1 text-xl font-black text-betf4-navy">
                  {formatMoney(summary.totals.netProfitVes, 'VES')}
                </div>
                <div className="text-xs font-semibold text-betf4-blue">
                  ≈ {formatMoney(summary.totals.netProfitUsd, 'USD')}
                </div>
              </div>
              <div className="rounded-2xl border border-betf4-border bg-white p-4 shadow-sm">
                <div className="text-[11px] font-semibold text-slate-500">Pagos Reportados</div>
                <div className="mt-1 text-sm font-bold text-betf4-navy">
                  ✅ {summary.paymentCounts.APROBADO} Aprob. · ⏳ {summary.paymentCounts.PENDIENTE} Pend. · ❌{' '}
                  {summary.paymentCounts.RECHAZADO} Rech.
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Tickets: {summary.ticketCounts.PAGADO} pagados / {summary.ticketCounts.SOLICITUD} solicitudes
                </div>
              </div>
            </div>

            {winners !== null && (
              <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-amber-950">
                    Resultado del Cruce Automático de Ganadores ({winners.length})
                  </h2>
                  <span className="text-xs text-amber-800">{winnersMeta}</span>
                </div>
                {winners.length === 0 ? (
                  <p className="mt-2 text-xs text-amber-900">
                    No se detectaron tickets ganadores en los resultados oficiales cargados hasta este momento.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {winners.map((w) => (
                      <div
                        key={w.ticketId}
                        className="rounded-xl border border-amber-300 bg-white p-3 text-xs shadow-sm"
                      >
                        <div className="flex justify-between font-bold text-betf4-navy">
                          <span>
                            🏆 {w.ticketCode} · {w.playerName}
                          </span>
                          <span className="text-betf4-blue">
                            Premio est.: {formatMoney(w.estimatedPrize, w.currency)}
                          </span>
                        </div>
                        <div className="mt-1 text-slate-600">
                          {w.lotteryName} · Jugada: <strong>{w.numbers}</strong> · Acierto: {w.matchedResult}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-betf4-border bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-betf4-navy">Vista Previa del Mensaje Diario</h2>
                  <button
                    type="button"
                    onClick={() => void handleCopyMessage()}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copied ? 'Copiado' : 'Copiar texto'}
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                  {(
                    [
                      { id: 'owner', label: 'Dueño' },
                      { id: 'admin', label: 'Administradora' },
                      { id: 'accountant', label: 'Contador/a' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveRoleTab(t.id)}
                      className={`rounded-md py-1.5 text-xs font-bold transition ${
                        activeRoleTab === t.id ? 'bg-white text-betf4-blue shadow-sm' : 'text-slate-500'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-betf4-border bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800">
                  {summary.messages[activeRoleTab]}
                </pre>
              </section>

              <section className="rounded-2xl border border-betf4-border bg-white p-5 shadow-sm">
                <h2 className="text-sm font-bold text-betf4-navy">
                  Configuración de Envío Automático (Telegram / WhatsApp / Correo)
                </h2>
                <form onSubmit={(e) => void handleSaveRecipients(e)} className="mt-3 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Hora diaria (Caracas)
                      </label>
                      <input
                        type="time"
                        value={scheduleTime}
                        onChange={(e) => setScheduleTime(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Bot Token Telegram {hasBotToken ? '(Guardado cifrado)' : '(opcional)'}
                      </label>
                      <input
                        type="password"
                        placeholder={hasBotToken ? '•••••••• (dejar vacío para conservar)' : '123456:ABC...'}
                        value={telegramBotToken}
                        onChange={(e) => setTelegramBotToken(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Webhook n8n / Correo / WhatsApp (opcional)
                    </label>
                    <input
                      type="url"
                      placeholder="https://n8n.tudominio.com/webhook/cierre-diario"
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    {recipients.map((r, idx) => (
                      <div key={r.role} className="rounded-xl border border-betf4-border bg-slate-50 p-3 text-xs">
                        <div className="mb-2 flex items-center justify-between font-bold text-slate-800">
                          <span>{r.label}</span>
                          <label className="inline-flex items-center gap-1 text-[11px] font-normal">
                            <input
                              type="checkbox"
                              checked={r.enabled}
                              onChange={(e) => {
                                const next = [...recipients];
                                next[idx] = { ...r, enabled: e.target.checked };
                                setRecipients(next);
                              }}
                            />
                            Activo
                          </label>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            type="email"
                            placeholder="Correo electrónico"
                            value={r.email}
                            onChange={(e) => {
                              const next = [...recipients];
                              next[idx] = { ...r, email: e.target.value };
                              setRecipients(next);
                            }}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                          />
                          <input
                            type="text"
                            placeholder="Telegram Chat ID"
                            value={r.telegramChatId}
                            onChange={(e) => {
                              const next = [...recipients];
                              next[idx] = { ...r, telegramChatId: e.target.value };
                              setRecipients(next);
                            }}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                          />
                          <input
                            type="text"
                            placeholder="WhatsApp (+58...)"
                            value={r.whatsappPhone}
                            onChange={(e) => {
                              const next = [...recipients];
                              next[idx] = { ...r, whatsappPhone: e.target.value };
                              setRecipients(next);
                            }}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Guardar Configuración de Envío
                  </button>
                </form>
              </section>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
