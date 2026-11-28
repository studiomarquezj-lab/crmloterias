'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, RefreshCw, XCircle } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { apiFetch } from '../../lib/api';
import { formatMoney } from '../../lib/currency';

interface PaymentReportRow {
  id: string;
  contactId: string;
  playerName: string;
  playerPhone: string;
  currency: string;
  method: string;
  amount: number;
  referenceNumber: string;
  senderBankOrName: string;
  notes: string;
  reviewStatus: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';
  reviewReason: string | null;
  screenshotDataUrl: string;
  createdAt: string;
}

export default function PaymentsPage() {
  const [reports, setReports] = useState<PaymentReportRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('PENDIENTE');
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const q = statusFilter ? `?status=${statusFilter}` : '';
      const data = await apiFetch<PaymentReportRow[]>(`/betf4/payments${q}`);
      setReports(data);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  async function handleReview(id: string, decision: 'APROBADO' | 'RECHAZADO') {
    const reason =
      decision === 'RECHAZADO'
        ? (window.prompt('Motivo del rechazo (opcional):') ?? undefined)
        : undefined;
    await apiFetch(`/betf4/payments/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, reason }),
    });
    await loadReports();
  }

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 lg:p-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-betf4-blue">
              <CreditCard className="h-4 w-4" />
              Control Financiero · Verificación Bancaria
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-betf4-navy">
              Verificación de Pagos
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Revisa referencias, bancos y capturas reportadas por jugadores antes de aprobar pagos en banco.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadReports()}
            className="inline-flex items-center gap-2 rounded-lg border border-betf4-border bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </header>

        <div className="mb-5 flex gap-2">
          {[
            { id: 'PENDIENTE', label: '⏳ Pendientes por verificar' },
            { id: 'APROBADO', label: '✅ Aprobados' },
            { id: 'RECHAZADO', label: '❌ Rechazados' },
            { id: '', label: 'Todos' },
          ].map((tab) => (
            <button
              key={tab.id || 'all'}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                statusFilter === tab.id
                  ? 'bg-betf4-blue text-white shadow-sm'
                  : 'border border-betf4-border bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {reports.map((r) => (
            <article
              key={r.id}
              className="flex flex-col justify-between rounded-2xl border border-betf4-border bg-white p-4 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-betf4-navy">{r.playerName}</div>
                    <div className="text-xs text-slate-500">{r.playerPhone}</div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      r.reviewStatus === 'APROBADO'
                        ? 'bg-betf4-surfaceAlt text-betf4-navy'
                        : r.reviewStatus === 'RECHAZADO'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {r.reviewStatus}
                  </span>
                </div>

                <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Monto:</span>
                    <span className="font-bold text-betf4-blue">
                      {formatMoney(r.amount, r.currency)}
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between">
                    <span className="text-slate-500">Medio:</span>
                    <span className="font-semibold text-betf4-navy">{r.method}</span>
                  </div>
                  <div className="mt-1 flex justify-between">
                    <span className="text-slate-500">Referencia:</span>
                    <span className="font-mono font-bold text-betf4-navy">{r.referenceNumber}</span>
                  </div>
                  <div className="mt-1 flex justify-between">
                    <span className="text-slate-500">Banco / Titular:</span>
                    <span className="font-semibold text-slate-800">{r.senderBankOrName}</span>
                  </div>
                </div>

                {r.screenshotDataUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewImg(r.screenshotDataUrl)}
                    className="mt-3 block w-full overflow-hidden rounded-xl border border-betf4-border bg-slate-100"
                  >
                    <img
                      src={r.screenshotDataUrl}
                      alt={`Comprobante ${r.referenceNumber}`}
                      className="h-40 w-full object-contain"
                    />
                  </button>
                )}
              </div>

              {r.reviewStatus === 'PENDIENTE' && (
                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => void handleReview(r.id, 'APROBADO')}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-betf4-blue py-2 text-xs font-bold text-white hover:bg-betf4-blueDark"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Aprobar Pago
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleReview(r.id, 'RECHAZADO')}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Rechazar
                  </button>
                </div>
              )}
            </article>
          ))}

          {reports.length === 0 && (
            <div className="col-span-full rounded-2xl border border-dashed border-betf4-border bg-white p-10 text-center text-sm text-slate-400">
              No hay reportes de pago en este estado.
            </div>
          )}
        </div>

        {previewImg && (
          <div
            onClick={() => setPreviewImg(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-6"
          >
            <img
              src={previewImg}
              alt="Captura ampliada"
              className="max-h-[90vh] max-w-[90vw] rounded-2xl bg-white p-2 shadow-2xl"
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
