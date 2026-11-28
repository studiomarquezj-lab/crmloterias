'use client';

import { Printer } from 'lucide-react';
import { formatMoney } from '../lib/currency';

export interface PrintedTicketProps {
  ticketCode: string;
  lotteryName: string;
  playMode?: string;
  drawTime: string;
  numbers: string;
  amount: number;
  currency: string;
  paymentMethod?: string;
  paymentReference?: string | null;
  playerName?: string;
  status: string;
  createdAt: string;
}

function BarcodeSvg({ code }: { code: string }) {
  // Código de barras visual determinístico basado en el serial del ticket
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 4;
  for (let i = 0; i < code.length; i++) {
    const ch = code.charCodeAt(i);
    const w1 = (ch % 3) + 1;
    const gap = ((ch >> 2) % 2) + 1;
    bars.push({ x: cursor, w: w1 });
    cursor += w1 + gap + 1;
    bars.push({ x: cursor, w: 1 });
    cursor += 3;
  }
  const width = Math.max(cursor + 4, 160);
  return (
    <svg viewBox={`0 0 ${width} 34`} className="mx-auto h-9 w-full max-w-[210px]" aria-hidden="true">
      {bars.map((b, idx) => (
        <rect key={idx} x={b.x} y={2} width={b.w} height={30} fill="#0f172a" />
      ))}
    </svg>
  );
}

/**
 * Ticket térmico impreso oficial de agencia de loterías.
 */
export function PrintedTicketCard(props: PrintedTicketProps) {
  const statusBadge =
    props.status === 'SOLICITUD'
      ? { label: 'SOLICITUD · PEND. PAGO', cls: 'bg-amber-100 text-amber-900' }
      : props.status === 'COBRADO' || props.status === 'PREMIADO'
        ? { label: '🏆 COBRADO / PREMIADO', cls: 'bg-indigo-100 text-indigo-900' }
        : { label: '✅ PAGADO · ACTIVO', cls: 'bg-emerald-100 text-emerald-900' };

  return (
    <article className="relative overflow-hidden rounded-lg border border-slate-300 bg-white font-mono text-slate-900 shadow-md">
      {/* Franja superior tipo papel térmico perforado */}
      <div className="h-1.5 w-full bg-[repeating-linear-gradient(90deg,#0f172a_0,#0f172a_6px,transparent_6px,transparent_12px)] opacity-20" />

      <div className="p-4">
        <div className="border-b border-dashed border-slate-300 pb-2.5 text-center">
          <div className="text-[10px] font-bold tracking-[0.2em] text-slate-500">
            TAQUILLA OFICIAL AUTORIZADA
          </div>
          <div className="mt-0.5 text-sm font-black uppercase tracking-tight text-slate-950">
            {props.lotteryName}
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2 text-[11px]">
            <span className="font-bold text-slate-800">#{props.ticketCode}</span>
            <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${statusBadge.cls}`}>
              {statusBadge.label}
            </span>
          </div>
        </div>

        <div className="space-y-1 border-b border-dashed border-slate-300 py-2.5 text-[11px]">
          <div className="flex justify-between">
            <span className="text-slate-500">FECHA:</span>
            <span className="font-semibold">
              {new Date(props.createdAt).toLocaleString('es-VE', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
          {props.playerName && (
            <div className="flex justify-between">
              <span className="text-slate-500">JUGADOR:</span>
              <span className="truncate pl-2 font-semibold">{props.playerName}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-slate-500">SORTEO:</span>
            <span className="font-semibold">{props.drawTime}</span>
          </div>
          {props.playMode && (
            <div className="flex justify-between">
              <span className="text-slate-500">MODALIDAD:</span>
              <span className="font-semibold">{props.playMode}</span>
            </div>
          )}
        </div>

        {/* Detalle de la jugada */}
        <div className="border-b border-dashed border-slate-300 py-2.5">
          <div className="mb-1 flex justify-between text-[10px] font-bold uppercase text-slate-500">
            <span>JUGADA / NÚMEROS</span>
            <span>IMPORTE</span>
          </div>
          <div className="flex items-start justify-between gap-2 text-xs">
            <span className="font-black tracking-wide text-slate-950">{props.numbers}</span>
            <span className="shrink-0 font-black text-emerald-800">
              {formatMoney(props.amount, props.currency)}
            </span>
          </div>
        </div>

        {/* Totales y pago */}
        <div className="space-y-1 border-b border-dashed border-slate-300 py-2.5 text-[11px]">
          <div className="flex justify-between text-xs font-black">
            <span>TOTAL PAGADO:</span>
            <span>{formatMoney(props.amount, props.currency)}</span>
          </div>
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>MEDIO DE PAGO:</span>
            <span className="font-semibold text-slate-700">{props.paymentMethod ?? 'PAGO_MOVIL'}</span>
          </div>
          {props.paymentReference && (
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>REF. PAGO:</span>
              <span className="font-semibold text-slate-700">{props.paymentReference}</span>
            </div>
          )}
        </div>

        {/* Código de barras + Imprimir */}
        <div className="pt-3 text-center">
          <BarcodeSvg code={props.ticketCode} />
          <div className="mt-1 text-[9px] tracking-[0.25em] text-slate-500">
            {props.ticketCode} · VERIFICADO BETF4
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="mt-2.5 inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1 font-sans text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 print:hidden"
          >
            <Printer className="h-3 w-3" />
            Imprimir / Guardar PDF
          </button>
        </div>
      </div>

      {/* Borde inferior perforado */}
      <div className="h-1.5 w-full bg-[repeating-linear-gradient(90deg,#0f172a_0,#0f172a_6px,transparent_6px,transparent_12px)] opacity-20" />
    </article>
  );
}
