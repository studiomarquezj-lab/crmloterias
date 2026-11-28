'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, ShieldCheck, Wallet } from 'lucide-react';
import { apiFetch, formatVes } from '../../../lib/api';

interface ChatwootAppContextPayload {
  event?: string;
  data?: {
    contact?: {
      name?: string;
      phone_number?: string;
      email?: string;
    };
  };
}

interface MatchedContact {
  id: string;
  fullName: string;
  phoneE164: string;
  betf4PlayerId: string | null;
}

/**
 * Dashboard App oficial para embeber dentro de Chatwoot
 * (Chatwoot -> Configuración -> Integraciones -> Dashboard Apps -> https://crm.tudominio.com/embed/betf4)
 */
export default function ChatwootBetf4EmbedPage() {
  const [cwContactName, setCwContactName] = useState<string>('Esperando contexto de Chatwoot...');
  const [cwPhone, setCwPhone] = useState<string | null>(null);
  const [matched, setMatched] = useState<MatchedContact | null>(null);
  const [balanceVes, setBalanceVes] = useState<number | null>(null);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      try {
        const parsed =
          typeof event.data === 'string'
            ? (JSON.parse(event.data) as ChatwootAppContextPayload)
            : (event.data as ChatwootAppContextPayload);
        if (parsed?.event === 'appContext' && parsed.data?.contact) {
          const c = parsed.data.contact;
          setCwContactName(c.name ?? 'Cliente Chatwoot');
          if (c.phone_number) {
            setCwPhone(c.phone_number);
          }
        }
      } catch {
        // ignorar mensajes ajenos
      }
    }

    window.addEventListener('message', onMessage);
    window.parent?.postMessage('chatwoot-dashboard-app:fetch-info', '*');
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (!cwPhone) return;
    async function lookup() {
      try {
        const list = await apiFetch<MatchedContact[]>(
          `/contacts?search=${encodeURIComponent(cwPhone!)}`,
        );
        if (list[0]) {
          setMatched(list[0]);
          const b4 = await apiFetch<{ summary?: { availableBalance?: number } | null }>(
            `/betf4/contacts/${list[0].id}`,
          );
          setBalanceVes(b4.summary?.availableBalance ?? null);
        }
      } catch {
        // requiere sesión activa en el CRM
      }
    }
    void lookup();
  }, [cwPhone]);

  return (
    <main className="min-h-screen bg-slate-950 p-4 text-slate-100">
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <Wallet className="h-4 w-4" />
            Betf4 · Panel Chatwoot
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
            <ShieldCheck className="h-3 w-3 text-emerald-400" /> Auditado
          </span>
        </div>

        <div className="mt-3 border-t border-slate-800 pt-3">
          <div className="text-sm font-bold text-white">{matched?.fullName ?? cwContactName}</div>
          <div className="font-mono text-xs text-slate-400">{matched?.phoneE164 ?? cwPhone ?? '—'}</div>
          {matched?.betf4PlayerId && (
            <div className="mt-2 inline-block rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-400">
              ID Betf4: {matched.betf4PlayerId}
            </div>
          )}
        </div>

        {balanceVes != null && (
          <div className="mt-3 rounded-xl bg-slate-950 p-3">
            <div className="text-[11px] text-slate-400">Saldo Betf4</div>
            <div className="text-xl font-bold text-emerald-400">{formatVes(balanceVes)}</div>
          </div>
        )}

        <a
          href="/dashboard"
          target="_blank"
          rel="noreferrer"
          className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
        >
          Abrir CRM completo <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </main>
  );
}
