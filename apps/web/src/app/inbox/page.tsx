'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Link2,
  Lock,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Send,
  Sparkles,
  Ticket,
  Wallet,
} from 'lucide-react';
import { OFFICIAL_LOTTERIES, PLAY_MODES } from '@crm/contracts';
import { AppShell } from '../../components/AppShell';
import { apiFetch } from '../../lib/api';
import { formatMoney, PAYMENT_METHODS_BY_CURRENCY } from '../../lib/currency';
import {
  PIRAMIDE_HOURS,
  RULETICA_HOURS,
  ZODIAC_SIGNS,
  ZOO_ANIMALS,
  ZOO_HOURS,
} from '../../lib/lotteries';

interface ConversationRow {
  id: string;
  status: 'OPEN' | 'PENDING' | 'RESOLVED' | 'SNOOZED';
  channel: 'WHATSAPP' | 'TELEGRAM' | 'WEB' | string;
  unreadCount: number;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  contact: {
    id: string;
    fullName: string;
    phoneE164: string;
    betf4PlayerId: string | null;
  };
}

interface AttachmentData {
  kind: 'image' | 'audio';
  mimeType: string;
  dataUrl: string;
  fileName?: string;
}

interface MessageRow {
  id: string;
  direction: 'INBOUND' | 'OUTBOUND' | 'INTERNAL_NOTE';
  content: string | null;
  attachmentsJson?: AttachmentData | null;
  createdAt: string;
}

interface Betf4Context {
  adapterMode: 'MOCK' | 'HYBRID' | 'API';
  panelUrl: string;
  betf4PlayerId: string | null;
  summary: {
    externalId: string;
    currency: string;
    availableBalance?: number;
  } | null;
  recentManualActions: Array<{
    id: string;
    actionType: string;
    amount: number | null;
    currency: string;
    referenceCode: string | null;
    notes: string | null;
    createdAt: string;
  }>;
}

function channelBadge(channel: string) {
  if (channel === 'WHATSAPP') {
    return { label: 'WhatsApp Urgente', cls: 'bg-amber-100 text-amber-800' };
  }
  if (channel === 'TELEGRAM') {
    return { label: 'Telegram Ventas', cls: 'bg-sky-100 text-sky-800' };
  }
  return { label: 'Chat Oficial', cls: 'bg-betf4-surfaceAlt text-betf4-navy' };
}

export default function InboxPage() {
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [betf4, setBetf4] = useState<Betf4Context | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('OPEN');
  const [channelFilter, setChannelFilter] = useState<string>('');
  const [search, setSearch] = useState('');

  const [draft, setDraft] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);

  // Panel derecho: Tabs Venta de Ticket vs Pago/Premio
  const [rightTab, setRightTab] = useState<'TICKET' | 'BETF4'>('TICKET');
  const [linkInput, setLinkInput] = useState('');

  // Form Venta nativa de ticket de lotería (Multimoneda VES/USD/COP/BRL)
  const [lotteryName, setLotteryName] = useState<string>(OFFICIAL_LOTTERIES[0]);
  const [playMode, setPlayMode] = useState<string>(PLAY_MODES[0]);
  const [drawTime, setDrawTime] = useState('Siguiente sorteo');
  const [numbers, setNumbers] = useState('');
  const [ticketCurrency, setTicketCurrency] = useState<'VES' | 'USD' | 'COP' | 'BRL'>('VES');
  const [ticketPayMethod, setTicketPayMethod] = useState<string>('PAGO_MOVIL');
  const [ticketAmount, setTicketAmount] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [ticketInitialStatus, setTicketInitialStatus] = useState<'SOLICITUD' | 'PAGADO'>('SOLICITUD');
  const [ticketListFilter, setTicketListFilter] = useState<string>('');
  const [animalSearch, setAnimalSearch] = useState('');
  const [detectedPlay, setDetectedPlay] = useState<{
    lotteryName: string;
    playMode: string;
    drawTime: string;
    numbers: string;
    amount: number | null;
    currency: 'VES' | 'USD' | 'COP' | 'BRL';
    summary: string;
  } | null>(null);

  // Form acción manual Betf4
  const [actionType, setActionType] = useState<
    'RECHARGE_CONFIRMED' | 'PRIZE_PAYOUT_CONFIRMED' | 'TICKET_ISSUE_REPORTED'
  >('PRIZE_PAYOUT_CONFIRMED');
  const [actionAmount, setActionAmount] = useState('');
  const [actionRef, setActionRef] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);

  const selectedConv = conversations.find((c) => c.id === selectedId) ?? null;

  const loadConversations = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (channelFilter) params.set('channel', channelFilter);
    if (search.trim()) params.set('search', search.trim());
    const data = await apiFetch<ConversationRow[]>(`/conversations?${params.toString()}`);
    setConversations(data);
    if (!selectedId && data.length > 0) {
      setSelectedId(data[0]!.id);
    }
  }, [statusFilter, channelFilter, search, selectedId]);

  const loadThreadAndBetf4 = useCallback(async (convId: string, contactId: string) => {
    const [thread, b4] = await Promise.all([
      apiFetch<{ messages: MessageRow[] }>(`/conversations/${convId}/messages`),
      apiFetch<Betf4Context>(`/betf4/contacts/${contactId}`),
    ]);
    setMessages(thread.messages);
    setBetf4(b4);
    setLinkInput(b4.betf4PlayerId ?? '');

    // Analizar último mensaje entrante del jugador con el motor IA NLU
    const lastInbound = [...thread.messages].reverse().find((m) => m.direction === 'INBOUND' && m.content);
    if (lastInbound?.content) {
      try {
        const parsed = await apiFetch<{ play: typeof detectedPlay }>('/ai-agent/parse-message', {
          method: 'POST',
          body: JSON.stringify({ text: lastInbound.content }),
        });
        setDetectedPlay(parsed.play ?? null);
      } catch {
        setDetectedPlay(null);
      }
    } else {
      setDetectedPlay(null);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (selectedConv) {
      void loadThreadAndBetf4(selectedConv.id, selectedConv.contact.id);
    } else {
      setMessages([]);
      setBetf4(null);
    }
  }, [selectedConv, loadThreadAndBetf4]);

  async function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    if (!selectedConv || !draft.trim()) return;
    await apiFetch(`/conversations/${selectedConv.id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: draft.trim(), isInternalNote }),
    });
    setDraft('');
    await loadThreadAndBetf4(selectedConv.id, selectedConv.contact.id);
    await loadConversations();
  }

  async function handleResolve() {
    if (!selectedConv) return;
    const nextStatus = selectedConv.status === 'RESOLVED' ? 'OPEN' : 'RESOLVED';
    await apiFetch(`/conversations/${selectedConv.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadConversations();
  }

  async function handleLinkBetf4(e: FormEvent) {
    e.preventDefault();
    if (!selectedConv || !linkInput.trim()) return;
    await apiFetch(`/betf4/contacts/${selectedConv.contact.id}/link`, {
      method: 'POST',
      body: JSON.stringify({ betf4PlayerId: linkInput.trim() }),
    });
    setFeedback('ID de Betf4 vinculado');
    await loadThreadAndBetf4(selectedConv.id, selectedConv.contact.id);
  }

  async function handleIssueTicket(e: FormEvent) {
    e.preventDefault();
    if (!selectedConv || !numbers.trim() || !ticketAmount) return;
    setTicketError(null);
    setFeedback(null);
    const idempotencyKey = crypto.randomUUID();
    try {
      const res = await apiFetch<{ ticketCode?: string }>('/betf4/tickets', {
        method: 'POST',
        body: JSON.stringify({
          contactId: selectedConv.contact.id,
          conversationId: selectedConv.id,
          lotteryName,
          playMode,
          drawTime,
          numbers: numbers.trim(),
          amountVes: Number(ticketAmount),
          currency: ticketCurrency,
          paymentMethod: ticketPayMethod,
          paymentReference: paymentRef.trim() || undefined,
          initialStatus: ticketInitialStatus,
          idempotencyKey,
        }),
      });
      setNumbers('');
      setTicketAmount('');
      setPaymentRef('');
      setFeedback(
        `${ticketInitialStatus === 'SOLICITUD' ? 'Solicitud creada' : 'Ticket PAGADO'} ${res.ticketCode ?? ''} (Pipeline actualizado automáticamente)`,
      );
      await loadThreadAndBetf4(selectedConv.id, selectedConv.contact.id);
      await loadConversations();
    } catch (err) {
      setTicketError(
        err instanceof Error
          ? err.message
          : 'No se pudo emitir la jugada (sorteo cerrado o datos inválidos).',
      );
    }
  }

  async function handleChangeTicketStatus(ticketId: string, nextStatus: 'PAGADO' | 'COBRADO') {
    if (!selectedConv) return;
    await apiFetch(`/betf4/tickets/${ticketId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: nextStatus,
        conversationId: selectedConv.id,
      }),
    });
    setFeedback(
      nextStatus === 'PAGADO'
        ? '✅ Pago confirmado → Ticket PAGADO (Kanban actualizado)'
        : '🏆 Premio marcado como COBRADO',
    );
    await loadThreadAndBetf4(selectedConv.id, selectedConv.contact.id);
    await loadConversations();
  }

  async function handleLogBetf4Action(e: FormEvent) {
    e.preventDefault();
    if (!selectedConv) return;
    await apiFetch('/betf4/manual-actions', {
      method: 'POST',
      body: JSON.stringify({
        contactId: selectedConv.contact.id,
        actionType,
        amount: actionAmount ? Number(actionAmount) : undefined,
        currency: 'VES',
        referenceCode: actionRef.trim() || undefined,
      }),
    });
    setActionAmount('');
    setActionRef('');
    setFeedback('Movimiento registrado y auditado en VES');
    await loadThreadAndBetf4(selectedConv.id, selectedConv.contact.id);
  }

  return (
    <AppShell>
      <div
        className={`grid h-screen grid-cols-1 ${
          showLeftPanel && showRightPanel
            ? 'lg:grid-cols-[300px_1fr_360px]'
            : showLeftPanel
              ? 'lg:grid-cols-[300px_1fr]'
              : showRightPanel
                ? 'lg:grid-cols-[1fr_360px]'
                : 'lg:grid-cols-[1fr]'
        }`}
      >
        {/* Columna 1: Lista de conversaciones + filtro 3 canales */}
        {showLeftPanel && (
        <section className="flex flex-col border-r border-betf4-border bg-white">
          <div className="border-b border-betf4-border p-4">
            <h1 className="text-base font-bold text-betf4-navy">Bandeja Unificada</h1>
            <div className="relative mt-2.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar jugador, +58 o ID Betf4..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-lg border border-betf4-border bg-slate-50 py-2 pl-9 pr-3 text-xs text-betf4-navy placeholder-slate-400 outline-none focus:border-betf4-blue focus:bg-white"
              />
            </div>

            {/* Filtro de los 3 canales */}
            <div className="mt-2.5 flex flex-wrap gap-1">
              {[
                { id: '', label: 'Todos' },
                { id: 'WEB', label: 'Chat Oficial' },
                { id: 'TELEGRAM', label: 'Telegram' },
                { id: 'WHATSAPP', label: 'WA Urgente' },
              ].map((ch) => (
                <button
                  key={ch.id || 'all'}
                  type="button"
                  onClick={() => setChannelFilter(ch.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    channelFilter === ch.id
                      ? 'bg-betf4-blue text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>

            <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {(['OPEN', 'PENDING', 'RESOLVED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md py-1 text-[11px] font-semibold transition ${
                    statusFilter === st ? 'bg-white text-betf4-navy shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {st === 'OPEN' ? 'Abiertos' : st === 'PENDING' ? 'Pend.' : 'Resueltos'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
            {conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Sin conversaciones en este filtro. Prueba enviar un mensaje desde el Chat Web Móvil.
              </div>
            ) : (
              conversations.map((conv) => {
                const active = conv.id === selectedId;
                const badge = channelBadge(conv.channel);
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedId(conv.id)}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition ${
                      active
                        ? 'border-l-2 border-l-betf4-blue bg-betf4-surfaceAlt/70'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-betf4-surfaceAlt text-xs font-bold text-betf4-navy">
                      {conv.contact.fullName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-betf4-navy">
                          {conv.contact.fullName}
                        </span>
                        <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">{conv.contact.phoneE164}</div>
                      <div className="mt-1 truncate text-xs text-slate-600">
                        {conv.lastMessagePreview ?? 'Sin mensajes'}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>
        )}

        {/* Columna 2: Hilo de conversación (soporta texto, notas de voz e imágenes) */}
        <section className="flex min-w-0 flex-col bg-slate-50">
          {selectedConv ? (
            <>
              <header className="flex items-center justify-between gap-2 border-b border-betf4-border bg-white px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowLeftPanel((v) => !v)}
                    title={showLeftPanel ? 'Ocultar lista de chats' : 'Mostrar lista de chats'}
                    className="hidden rounded-lg border border-betf4-border p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-betf4-navy lg:inline-flex"
                  >
                    {showLeftPanel ? (
                      <PanelLeftClose className="h-4 w-4" />
                    ) : (
                      <PanelLeftOpen className="h-4 w-4" />
                    )}
                  </button>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-betf4-surfaceAlt text-sm font-bold text-betf4-navy">
                    {selectedConv.contact.fullName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-betf4-navy">
                      {selectedConv.contact.fullName}
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      {selectedConv.contact.phoneE164} · {channelBadge(selectedConv.channel).label}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleResolve()}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      selectedConv.status === 'RESOLVED'
                        ? 'bg-betf4-blue text-white hover:bg-betf4-blueDark'
                        : 'border border-betf4-border bg-white text-slate-700 hover:border-emerald-300 hover:bg-betf4-surfaceAlt hover:text-betf4-navy'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {selectedConv.status === 'RESOLVED' ? 'Reabrir' : 'Resolver'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRightPanel((v) => !v)}
                    title={showRightPanel ? 'Ocultar panel de tickets' : 'Mostrar panel de tickets'}
                    className="hidden items-center gap-1 rounded-lg border border-betf4-border px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-betf4-navy lg:inline-flex"
                  >
                    {showRightPanel ? (
                      <PanelRightClose className="h-4 w-4" />
                    ) : (
                      <>
                        <PanelRightOpen className="h-4 w-4" />
                        <span>Taquilla</span>
                      </>
                    )}
                  </button>
                </div>
              </header>

              <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-5">
                {messages.map((m) => {
                  const isInbound = m.direction === 'INBOUND';
                  const isNote = m.direction === 'INTERNAL_NOTE';
                  const att = m.attachmentsJson;
                  return (
                    <div
                      key={m.id}
                      className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                        isNote
                          ? 'self-end border border-amber-300 bg-amber-50 text-amber-950'
                          : isInbound
                            ? 'self-start rounded-tl-sm border border-betf4-border bg-white text-betf4-navy'
                            : 'self-end rounded-tr-sm bg-betf4-blue text-white'
                      }`}
                    >
                      {isNote && (
                        <div className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                          <Lock className="h-3 w-3" /> Nota interna
                        </div>
                      )}
                      {att?.kind === 'image' && (
                        <img
                          src={att.dataUrl}
                          alt={att.fileName ?? 'Comprobante'}
                          className="mb-2 max-h-64 rounded-lg border border-betf4-border object-contain"
                        />
                      )}
                      {att?.kind === 'audio' && (
                        <audio controls src={att.dataUrl} className="mb-2 h-9 w-56" />
                      )}
                      {m.content && <div className="whitespace-pre-line leading-relaxed">{m.content}</div>}
                      <div
                        className={`mt-1 text-right text-[10px] ${
                          isInbound || isNote ? 'text-slate-400' : 'text-emerald-100'
                        }`}
                      >
                        {new Date(m.createdAt).toLocaleTimeString('es-VE', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => void handleSendMessage(e)}
                className="border-t border-betf4-border bg-white p-4"
              >
                <div className="mb-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsInternalNote(false)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                      !isInternalNote ? 'bg-betf4-blue text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    Responder al jugador
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsInternalNote(true)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                      isInternalNote ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    Nota interna
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      isInternalNote
                        ? 'Escribe una nota interna para el equipo...'
                        : 'Escribe tu respuesta para el jugador...'
                    }
                    className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-betf4-navy placeholder-slate-400 outline-none focus:border-betf4-blue focus:bg-white"
                  />
                  <button
                    type="submit"
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition ${
                      isInternalNote
                        ? 'bg-amber-500 hover:bg-amber-600'
                        : 'bg-betf4-blue hover:bg-betf4-blueDark'
                    }`}
                  >
                    <Send className="h-4 w-4" />
                    Enviar
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-slate-400">
              <MessageSquare className="h-10 w-10 opacity-40" />
              <p className="text-sm">Selecciona una conversación para atender y vender loterías.</p>
            </div>
          )}
        </section>

        {/* Columna 3: Módulo Nativo de Venta de Loterías + Betf4 */}
        {showRightPanel && (
        <aside className="overflow-y-auto border-l border-betf4-border bg-white p-4">
          <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setRightTab('TICKET')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition ${
                rightTab === 'TICKET' ? 'bg-white text-betf4-blue shadow-sm' : 'text-slate-500'
              }`}
            >
              <Ticket className="h-3.5 w-3.5" />
              Vender Ticket
            </button>
            <button
              type="button"
              onClick={() => setRightTab('BETF4')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition ${
                rightTab === 'BETF4' ? 'bg-white text-betf4-navy shadow-sm' : 'text-slate-500'
              }`}
            >
              <Wallet className="h-3.5 w-3.5" />
              Cuenta Betf4
            </button>
          </div>

          {feedback && (
            <div className="mb-3 rounded-lg border border-betf4-border bg-betf4-surfaceAlt px-3 py-2 text-xs font-medium text-betf4-navy">
              {feedback}
            </div>
          )}

          {ticketError && (
            <div className="mb-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{ticketError}</span>
            </div>
          )}

          {selectedConv && betf4 ? (
            rightTab === 'TICKET' ? (
              <div className="space-y-4">
                {detectedPlay && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-bold text-indigo-900">
                        <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                        Jugada detectada por IA
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLotteryName(detectedPlay.lotteryName);
                          setPlayMode(detectedPlay.playMode);
                          setDrawTime(detectedPlay.drawTime);
                          setNumbers(detectedPlay.numbers);
                          if (detectedPlay.amount) setTicketAmount(String(detectedPlay.amount));
                          setTicketCurrency(detectedPlay.currency);
                          setTicketPayMethod(PAYMENT_METHODS_BY_CURRENCY[detectedPlay.currency][0]!.code);
                        }}
                        className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700"
                      >
                        Cargar en 1 clic
                      </button>
                    </div>
                    <div className="mt-1 font-medium text-indigo-800">{detectedPlay.summary}</div>
                  </div>
                )}

                <form
                  onSubmit={(e) => void handleIssueTicket(e)}
                  className="space-y-3 rounded-xl border border-betf4-border bg-betf4-surfaceAlt/40 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-betf4-navy">
                      Emisión Nativa de Ticket (Betf4)
                    </span>
                    <span className="rounded bg-betf4-surfaceAlt px-2 py-0.5 text-[10px] font-bold text-betf4-navy">
                      {betf4.adapterMode}
                    </span>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Lotería Oficial
                    </label>
                    <select
                      value={lotteryName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLotteryName(val);
                        if (val === 'Zoológico Activo') {
                          setPlayMode('Jugada Oficial');
                        } else if (val === 'Triple Pirámide de Oro') {
                          setPlayMode('Triple (×600)');
                        }
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy outline-none focus:border-betf4-blue"
                    >
                      {OFFICIAL_LOTTERIES.map((lot) => (
                        <option key={lot} value={lot}>
                          {lot}
                        </option>
                      ))}
                    </select>
                  </div>

                  {lotteryName === 'Zoológico Activo' ? (
                    <div className="rounded-lg border border-betf4-border bg-white px-2.5 py-2 text-[11px] text-slate-700">
                      <span className="font-bold text-betf4-navy">Modalidad única oficial:</span> Acierto ×60 · Aprox. ×2 · Comodín (63) ×120
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Modalidad
                      </label>
                      <select
                        value={playMode}
                        onChange={(e) => setPlayMode(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy outline-none"
                      >
                        {PLAY_MODES.filter(
                          (m) => !m.includes('Animalito') && !m.includes('Comodín') && !m.includes('Aproximación'),
                        ).map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Moneda
                      </label>
                      <select
                        value={ticketCurrency}
                        onChange={(e) => {
                          const cur = e.target.value as 'VES' | 'USD' | 'COP' | 'BRL';
                          setTicketCurrency(cur);
                          setTicketPayMethod(PAYMENT_METHODS_BY_CURRENCY[cur][0]!.code);
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-betf4-navy outline-none"
                      >
                        <option value="VES">VES (Bs.)</option>
                        <option value="USD">USD ($)</option>
                        <option value="COP">COP ($)</option>
                        <option value="BRL">BRL (R$)</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Medio de pago
                      </label>
                      <select
                        value={ticketPayMethod}
                        onChange={(e) => setTicketPayMethod(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy outline-none"
                      >
                        {PAYMENT_METHODS_BY_CURRENCY[ticketCurrency].map((pm) => (
                          <option key={pm.code} value={pm.code}>
                            {pm.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Hora / Sorteo
                      </label>
                      <input
                        type="text"
                        value={drawTime}
                        onChange={(e) => setDrawTime(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Monto ({ticketCurrency})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        placeholder="200.00"
                        value={ticketAmount}
                        onChange={(e) => setTicketAmount(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy outline-none focus:border-betf4-blue"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Horarios rápidos
                    </label>
                    <div className="flex flex-wrap gap-1">
                      {(lotteryName === 'Zoológico Activo'
                        ? ZOO_HOURS
                        : lotteryName === 'Ruletica Millonaria'
                          ? RULETICA_HOURS
                          : PIRAMIDE_HOURS
                      ).map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setDrawTime(h)}
                          className={`rounded-md px-2 py-1 text-[10px] font-bold transition ${
                            drawTime === h
                              ? 'bg-betf4-blue text-white'
                              : 'border border-betf4-border bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {h}
                        </button>
                      ))}
                    </div>
                  </div>

                  {lotteryName === 'Zoológico Activo' && (
                    <div className="rounded-lg border border-betf4-border bg-white p-2">
                      <input
                        type="text"
                        placeholder="Buscar animalito (ej. Jaguar, 63, Comodín, Tigre)..."
                        value={animalSearch}
                        onChange={(e) => setAnimalSearch(e.target.value)}
                        className="mb-1.5 w-full rounded border border-betf4-border bg-slate-50 px-2 py-1 text-[11px] outline-none focus:border-betf4-blue"
                      />
                      <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                        {ZOO_ANIMALS.filter(
                          (a) =>
                            !animalSearch.trim() ||
                            a.name.toLowerCase().includes(animalSearch.trim().toLowerCase()) ||
                            a.code.includes(animalSearch.trim()),
                        )
                          .slice(0, 24)
                          .map((a) => (
                            <button
                              key={a.code}
                              type="button"
                              onClick={() => {
                                const label = `${a.code} ${a.name}`;
                                setNumbers((prev) => (prev ? `${prev} · ${label}` : label));
                              }}
                              className="rounded border border-betf4-border bg-betf4-surfaceAlt px-1.5 py-0.5 text-[10px] font-semibold text-emerald-900 hover:bg-betf4-blue hover:text-white"
                            >
                              {a.code} {a.name}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}

                  {lotteryName === 'Triple Pirámide de Oro' && playMode.includes('Zodiacal') && (
                    <div className="flex flex-wrap gap-1">
                      {ZODIAC_SIGNS.map((sign) => (
                        <button
                          key={sign}
                          type="button"
                          onClick={() =>
                            setNumbers((prev) => (prev ? `${prev} ${sign}` : sign))
                          }
                          className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900 hover:bg-amber-500 hover:text-white"
                        >
                          {sign}
                        </button>
                      ))}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Números / Jugada
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: 452 Triple A, 07 Perro"
                      value={numbers}
                      onChange={(e) => setNumbers(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy outline-none focus:border-betf4-blue"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Ref. Pago Móvil (opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Últimos 6 dígitos"
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Estado inicial
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTicketInitialStatus('SOLICITUD')}
                        className={`rounded-lg border py-1.5 text-[11px] font-bold transition ${
                          ticketInitialStatus === 'SOLICITUD'
                            ? 'border-amber-400 bg-amber-50 text-amber-900'
                            : 'border-betf4-border bg-white text-slate-500'
                        }`}
                      >
                        ⏳ Solicitud (Pend. Pago)
                      </button>
                      <button
                        type="button"
                        onClick={() => setTicketInitialStatus('PAGADO')}
                        className={`rounded-lg border py-1.5 text-[11px] font-bold transition ${
                          ticketInitialStatus === 'PAGADO'
                            ? 'border-betf4-blue bg-betf4-surfaceAlt text-emerald-900'
                            : 'border-betf4-border bg-white text-slate-500'
                        }`}
                      >
                        ✅ Pagado (Confirmado)
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-lg bg-betf4-blue py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-betf4-blueDark"
                  >
                    {ticketInitialStatus === 'SOLICITUD'
                      ? '⏳ Registrar Solicitud de Jugada'
                      : '🎟️ Emitir Ticket PAGADO y Notificar'}
                  </button>
                </form>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">Control de Tickets</span>
                  </div>
                  <div className="mb-2 grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1">
                    {[
                      { id: '', label: 'Todos' },
                      { id: 'SOLICITUD', label: 'Solic.' },
                      { id: 'PAGADO', label: 'Pagados' },
                      { id: 'COBRADO', label: 'Cobrados' },
                    ].map((st) => (
                      <button
                        key={st.id || 'all-t'}
                        type="button"
                        onClick={() => setTicketListFilter(st.id)}
                        className={`rounded py-1 text-[10px] font-bold ${
                          ticketListFilter === st.id
                            ? 'bg-white text-betf4-blue shadow-sm'
                            : 'text-slate-500'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-2">
                    {betf4.recentManualActions
                      .map((act) => {
                        let parsedStatus = 'PAGADO';
                        let lottery = '';
                        if (act.notes?.startsWith('{')) {
                          try {
                            const m = JSON.parse(act.notes) as { status?: string; lotteryName?: string };
                            parsedStatus = (m.status ?? 'PAGADO').toUpperCase();
                            lottery = m.lotteryName ?? '';
                          } catch {
                            parsedStatus = 'PAGADO';
                          }
                        } else if (act.actionType === 'PRIZE_PAYOUT_CONFIRMED') {
                          parsedStatus = 'COBRADO';
                        }
                        return { ...act, parsedStatus, lottery };
                      })
                      .filter((act) => !ticketListFilter || act.parsedStatus === ticketListFilter)
                      .slice(0, 8)
                      .map((act) => (
                        <div
                          key={act.id}
                          className="rounded-lg border border-betf4-border bg-slate-50 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-betf4-navy">
                              {act.referenceCode ?? act.actionType}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                act.parsedStatus === 'SOLICITUD'
                                  ? 'bg-amber-100 text-amber-900'
                                  : act.parsedStatus === 'COBRADO'
                                    ? 'bg-indigo-100 text-indigo-900'
                                    : 'bg-betf4-surfaceAlt text-emerald-900'
                              }`}
                            >
                              {act.parsedStatus}
                            </span>
                          </div>
                          {act.lottery && (
                            <div className="mt-0.5 text-[11px] font-medium text-slate-600">
                              {act.lottery}
                            </div>
                          )}
                          {act.amount != null && (
                            <div className="mt-0.5 font-bold text-betf4-blue">
                              {formatMoney(act.amount, act.currency)}
                            </div>
                          )}
                          <div className="mt-2 flex gap-1.5">
                            {act.parsedStatus === 'SOLICITUD' && (
                              <button
                                type="button"
                                onClick={() => void handleChangeTicketStatus(act.id, 'PAGADO')}
                                className="flex-1 rounded bg-betf4-blue py-1 text-[10px] font-bold text-white hover:bg-betf4-blueDark"
                              >
                                ✅ Confirmar Pago → PAGADO
                              </button>
                            )}
                            {act.parsedStatus === 'PAGADO' && (
                              <button
                                type="button"
                                onClick={() => void handleChangeTicketStatus(act.id, 'COBRADO')}
                                className="flex-1 rounded bg-indigo-600 py-1 text-[10px] font-bold text-white hover:bg-indigo-700"
                              >
                                🏆 Marcar Premio → COBRADO
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-betf4-border bg-slate-50 p-3.5">
                  <div className="text-xs font-semibold text-slate-600">Vincular ID Betf4</div>
                  <form onSubmit={(e) => void handleLinkBetf4(e)} className="mt-2 flex gap-1.5">
                    <input
                      type="text"
                      value={linkInput}
                      onChange={(e) => setLinkInput(e.target.value)}
                      placeholder="ID jugador en Betf4"
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-betf4-navy outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Link2 className="h-3 w-3" />
                      Guardar
                    </button>
                  </form>
                </div>

                <form
                  onSubmit={(e) => void handleLogBetf4Action(e)}
                  className="space-y-2.5 rounded-xl border border-betf4-border bg-slate-50 p-3.5"
                >
                  <div className="text-xs font-bold text-betf4-navy">Registrar Pago de Premio / Recarga</div>
                  <select
                    value={actionType}
                    onChange={(e) => setActionType(e.target.value as typeof actionType)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy"
                  >
                    <option value="PRIZE_PAYOUT_CONFIRMED">Pago de premio confirmado</option>
                    <option value="RECHARGE_CONFIRMED">Recarga de saldo confirmada</option>
                    <option value="TICKET_ISSUE_REPORTED">Incidencia reportada</option>
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Monto en Bs. (VES)"
                    value={actionAmount}
                    onChange={(e) => setActionAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy"
                  />
                  <input
                    type="text"
                    placeholder="Referencia bancaria"
                    value={actionRef}
                    onChange={(e) => setActionRef(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Guardar registro auditado
                  </button>
                </form>
              </div>
            )
          ) : (
            <div className="rounded-xl border border-dashed border-betf4-border bg-slate-50 p-6 text-center text-xs text-slate-400">
              Selecciona una conversación para emitir tickets o ver Betf4.
            </div>
          )}
        </aside>
        )}
      </div>
    </AppShell>
  );
}
