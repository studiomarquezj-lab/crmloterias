'use client';

import { Printer } from 'lucide-react';
import { formatMoney } from '../lib/currency';
import { Betf4Ribbon } from './Betf4Ribbon';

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
        <rect key={idx} x={b.x} y={2} width={b.w} height={30} fill="#071B31" />
      ))}
    </svg>
  );
}

/**
 * Ticket térmico impreso oficial Betf4.
 */
export function PrintedTicketCard(props: PrintedTicketProps) {
  const statusBadge =
    props.status === 'SOLICITUD'
      ? { label: 'SOLICITUD · PEND. PAGO', cls: 'bg-betf4-yellow text-betf4-navy' }
      : props.status === 'COBRADO' || props.status === 'PREMIADO'
        ? { label: '🏆 COBRADO / PREMIADO', cls: 'bg-betf4-blue text-white' }
        : { label: '✅ PAGADO · ACTIVO', cls: 'bg-betf4-green text-white' };

  return (
    <article className="relative overflow-hidden rounded-xl border border-betf4-border bg-white font-mono text-betf4-navy shadow-betf4">
      <Betf4Ribbon heightClass="h-1.5" />

      <div className="p-4">
        <div className="border-b border-dashed border-betf4-border pb-2.5 text-center">
          <img
            src="/betf4-logo.svg"
            alt="BETF4"
            className="mx-auto mb-1.5 h-7 w-auto object-contain"
          />
          <div className="text-[10px] font-bold tracking-[0.18em] text-betf4-blue">
            TAQUILLA OFICIAL AUTORIZADA
          </div>
          <div className="mt-0.5 text-sm font-black uppercase tracking-tight text-betf4-navy">
            {props.lotteryName}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 text-[11px]">
            <span className="font-bold text-betf4-navy">#{props.ticketCode}</span>
            <span className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${statusBadge.cls}`}>
              {statusBadge.label}
            </span>
          </div>
        </div>

        <div className="space-y-1 border-b border-dashed border-betf4-border py-2.5 text-[11px]">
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

        <div className="border-b border-dashed border-betf4-border py-2.5">
          <div className="mb-1 flex justify-between text-[10px] font-bold uppercase text-slate-500">
            <span>JUGADA / NÚMEROS</span>
            <span>IMPORTE</span>
          </div>
          <div className="flex items-start justify-between gap-2 text-xs">
            <span className="font-black tracking-wide text-betf4-navy">{props.numbers}</span>
            <span className="shrink-0 font-black text-betf4-green">
              {formatMoney(props.amount, props.currency)}
            </span>
          </div>
        </div>

        <div className="space-y-1 border-b border-dashed border-betf4-border py-2.5 text-[11px]">
          <div className="flex justify-between text-xs font-black text-betf4-navy">
            <span>TOTAL:</span>
            <span>{formatMoney(props.amount, props.currency)}</span>
          </div>
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>MEDIO DE PAGO:</span>
            <span className="font-semibold text-betf4-navy">{props.paymentMethod ?? 'PAGO_MOVIL'}</span>
          </div>
          {props.paymentReference && (
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>REF. PAGO:</span>
              <span className="font-semibold text-betf4-navy">{props.paymentReference}</span>
            </div>
          )}
        </div>

        <div className="pt-3 text-center">
          <BarcodeSvg code={props.ticketCode} />
          <div className="mt-1 text-[9px] font-bold tracking-[0.22em] text-slate-500">
            {props.ticketCode} · VERIFICADO BETF4
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-betf4-border bg-betf4-surface px-3 py-1 font-sans text-[11px] font-bold text-betf4-blue transition hover:bg-betf4-surfaceAlt print:hidden"
          >
            <Printer className="h-3 w-3" />
            Imprimir / Guardar PDF
          </button>
        </div>
      </div>

      <div className="h-1.5 w-full bg-[repeating-linear-gradient(90deg,#071B31_0,#071B31_6px,transparent_6px,transparent_12px)] opacity-15" />
    </article>
  );
}
