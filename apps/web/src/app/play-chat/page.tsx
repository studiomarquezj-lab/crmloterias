'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  ImagePlus,
  LogOut,
  Mic,
  Send,
  ShieldCheck,
  Square,
  Ticket,
  Trophy,
  X,
} from 'lucide-react';
import { OFFICIAL_LOTTERIES } from '@crm/contracts';
import { Betf4Ribbon } from '../../components/Betf4Ribbon';
import { PrintedTicketCard } from '../../components/PrintedTicketCard';
import { PAYMENT_METHODS_BY_CURRENCY } from '../../lib/currency';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

interface PlayerProfile {
  id: string;
  fullName: string;
  phoneE164: string;
  email?: string | null;
  idDocDisplay?: string;
}

interface PlayerAttachment {
  kind: 'image' | 'audio';
  mimeType: string;
  dataUrl: string;
  fileName?: string;
}

interface ChatMessage {
  id: string;
  direction: 'INBOUND' | 'OUTBOUND';
  senderType: string;
  content: string | null;
  attachment?: PlayerAttachment | null;
  createdAt: string;
}

interface PlayerTicket {
  id: string;
  ticketCode: string;
  lotteryName: string;
  playMode: string;
  drawTime: string;
  numbers: string;
  amountVes: number;
  currency: string;
  paymentMethod: string;
  paymentReference: string | null;
  playerName: string;
  status: string;
  createdAt: string;
}

interface StoredPaymentMethod {
  id: string;
  currency: 'VES' | 'USD' | 'COP' | 'BRL';
  method: string;
  holderName: string;
  bankOrProvider?: string;
  accountOrPhone: string;
  holderDocId?: string;
}

interface LotteryResultItem {
  lottery: string;
  drawTime: string;
  result: string;
  date: string;
}

/**
 * Taquilla Oficial Online (Responsive: WhatsApp Web / Telegram Desktop en PC y Móvil-First en celular)
 */
export default function PlayChatPage() {
  const [token, setToken] = useState<string | null>(null);
  const [player, setPlayer] = useState<PlayerProfile | null>(null);

  // Auth real: LOGIN | REGISTER | VERIFY_OTP
  const [authMode, setAuthMode] = useState<'LOGIN' | 'REGISTER' | 'VERIFY_OTP'>('LOGIN');
  const [loginIdentifier, setLoginIdentifier] = useState('jugador.demo@loterias.local');
  const [loginPassword, setLoginPassword] = useState('');

  // Registro completo del jugador + OTP anti-bots
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneInput, setPhoneInput] = useState('+58');
  const [emailInput, setEmailInput] = useState('');
  const [idDocType, setIdDocType] = useState<'V' | 'E' | 'P' | 'CC' | 'CPF'>('V');
  const [idDocNumber, setIdDocNumber] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [otpChannel, setOtpChannel] = useState<'EMAIL' | 'WHATSAPP'>('WHATSAPP');
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpInfo, setOtpInfo] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Chat + Sidebar tabs (Tickets | Pagos | Resultados)
  const [activeTab, setActiveTab] = useState<'TICKETS' | 'PAYMENTS' | 'RESULTS'>('TICKETS');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [lotteryFilter, setLotteryFilter] = useState<string>('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<string>('');

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [tickets, setTickets] = useState<PlayerTicket[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<StoredPaymentMethod[]>([]);
  const [results, setResults] = useState<LotteryResultItem[]>([]);

  // Form método de pago multimoneda (VES, USD, COP, BRL)
  const [payCurrency, setPayCurrency] = useState<'VES' | 'USD' | 'COP' | 'BRL'>('VES');
  const [payMethod, setPayMethod] = useState<string>('PAGO_MOVIL');
  const [payHolder, setPayHolder] = useState('');
  const [payBank, setPayBank] = useState('');
  const [payAccount, setPayAccount] = useState('');
  const [payDocId, setPayDocId] = useState('');
  const [paySavedMsg, setPaySavedMsg] = useState<string | null>(null);

  // Compositor + Panel de cuentas oficiales donde pagar (con botón Copiar)
  const [draft, setDraft] = useState('');
  const [recording, setRecording] = useState(false);
  const [sending, setSending] = useState(false);
  const [showOfficialPayInfo, setShowOfficialPayInfo] = useState(false);
  const [showReportPayment, setShowReportPayment] = useState(false);
  const [repCurrency, setRepCurrency] = useState<'VES' | 'USD' | 'COP' | 'BRL'>('VES');
  const [repMethod, setRepMethod] = useState('PAGO_MOVIL');
  const [repAmount, setRepAmount] = useState('');
  const [repRef, setRepRef] = useState('');
  const [repBank, setRepBank] = useState('');
  const [repImgDataUrl, setRepImgDataUrl] = useState('');
  const [repStatusMsg, setRepStatusMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const DEFAULT_OFFICIAL_ACCOUNTS = [
    {
      id: 'ves',
      title: 'Pago Móvil (Bolívares VES)',
      copyText: 'Banco: Banesco (0134) | Teléfono: 0412-7786726 | RIF: J-00000000-0',
      details: 'Banesco (0134) · 0412-7786726 · RIF J-00000000-0',
    },
    {
      id: 'usd_zelle',
      title: 'Zelle (Dólares USD)',
      copyText: 'Zelle: pagos@triplepiramidedeoro.com | Titular: Operadora Oficial',
      details: 'pagos@triplepiramidedeoro.com · Operadora Oficial',
    },
    {
      id: 'usd_binance',
      title: 'Binance Pay (USDT)',
      copyText: 'Binance Pay ID: 123456789 | Correo: binance@triplepiramidedeoro.com',
      details: 'Pay ID: 123456789 · binance@triplepiramidedeoro.com',
    },
    {
      id: 'cop',
      title: 'Nequi / Daviplata (Pesos COP)',
      copyText: 'Nequi Colombia: +57 300 000 0000 | Titular: Taquilla Oficial',
      details: 'Nequi +57 300 000 0000 · Taquilla Oficial',
    },
    {
      id: 'brl',
      title: 'PIX (Reales BRL)',
      copyText: 'Clave PIX: pix@triplepiramidedeoro.com | Titular: Taquilla Oficial',
      details: 'PIX: pix@triplepiramidedeoro.com',
    },
  ];
  const [officialPayAccounts, setOfficialPayAccounts] = useState(DEFAULT_OFFICIAL_ACCOUNTS);

  async function handleCopyPayAccount(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignorar si clipboard no está disponible
    }
  }

  function handleReportFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setRepImgDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmitPaymentReport(e: FormEvent) {
    e.preventDefault();
    if (!token || !repImgDataUrl) {
      setRepStatusMsg('Debes adjuntar la captura de pantalla del comprobante.');
      return;
    }
    setRepStatusMsg(null);
    const res = await fetch(`${API_BASE}/player-chat/report-payment`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        currency: repCurrency,
        method: repMethod,
        amount: Number(repAmount),
        referenceNumber: repRef.trim(),
        senderBankOrName: repBank.trim(),
        screenshotDataUrl: repImgDataUrl,
      }),
    });
    if (res.ok) {
      setRepAmount('');
      setRepRef('');
      setRepBank('');
      setRepImgDataUrl('');
      setShowReportPayment(false);
      await loadChatData(token);
    } else {
      const errBody = (await res.json().catch(() => ({}))) as { message?: string };
      setRepStatusMsg(
        typeof errBody.message === 'string'
          ? errBody.message
          : 'Revisa los datos (referencia min. 4 caracteres, monto y captura).',
      );
    }
  }

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Restaurar sesión automáticamente desde Cookie HttpOnly (30 días) o sessionStorage
    void (async () => {
      try {
        const res = await fetch(`${API_BASE}/player-chat/me`, {
          credentials: 'include',
        });
        if (res.ok) {
          const data = (await res.json()) as { playerToken?: string; player?: PlayerProfile };
          if (data.player) {
            const activeTok = data.playerToken || sessionStorage.getItem('player_chat_token') || 'cookie';
            sessionStorage.setItem('player_chat_token', activeTok);
            sessionStorage.setItem('player_chat_profile', JSON.stringify(data.player));
            setToken(activeTok);
            setPlayer(data.player);
            setPayHolder(data.player.fullName);
            return;
          }
        }
      } catch {
        // Fallback a sessionStorage si hay error temporal
      }
      const savedToken = sessionStorage.getItem('player_chat_token');
      const savedPlayer = sessionStorage.getItem('player_chat_profile');
      if (savedToken && savedPlayer) {
        setToken(savedToken);
        setPlayer(JSON.parse(savedPlayer) as PlayerProfile);
      }
    })();

    // Cargar cuentas receptoras oficiales dinámicas desde Configuración del CRM
    void (async () => {
      try {
        const res = await fetch(`${API_BASE}/settings/finance/public`);
        if (res.ok) {
          const fin = (await res.json()) as {
            receivingAccounts?: Array<{ id: string; title: string; copyText: string; details: string }>;
          };
          if (Array.isArray(fin.receivingAccounts) && fin.receivingAccounts.length > 0) {
            setOfficialPayAccounts(fin.receivingAccounts);
          }
        }
      } catch {
        // Usar cuentas por defecto
      }
    })();
  }, []);

  useEffect(() => {
    const first = PAYMENT_METHODS_BY_CURRENCY[payCurrency][0];
    if (first) setPayMethod(first.code);
  }, [payCurrency]);

  const loadChatData = useCallback(
    async (activeToken: string) => {
      const headers = { Authorization: `Bearer ${activeToken}` };
      const ticketParams = new URLSearchParams();
      if (lotteryFilter) ticketParams.set('lottery', lotteryFilter);
      if (ticketStatusFilter) ticketParams.set('status', ticketStatusFilter);
      const qTickets = ticketParams.toString() ? `?${ticketParams.toString()}` : '';
      const qLot = lotteryFilter ? `?lottery=${encodeURIComponent(lotteryFilter)}` : '';
      const [msgsRes, ticketsRes, payRes, resResults] = await Promise.all([
        fetch(`${API_BASE}/player-chat/messages`, { headers, credentials: 'include' }),
        fetch(`${API_BASE}/player-chat/tickets${qTickets}`, { headers, credentials: 'include' }),
        fetch(`${API_BASE}/player-chat/payment-methods`, { headers, credentials: 'include' }),
        fetch(`${API_BASE}/player-chat/results${qLot}`),
      ]);
      if (msgsRes.ok) setMessages((await msgsRes.json()) as ChatMessage[]);
      if (ticketsRes.ok) setTickets((await ticketsRes.json()) as PlayerTicket[]);
      if (payRes.ok) setPaymentMethods((await payRes.json()) as StoredPaymentMethod[]);
      if (resResults.ok) {
        const rData = (await resResults.json()) as { results?: LotteryResultItem[] };
        setResults(rData.results ?? []);
      }
    },
    [lotteryFilter, ticketStatusFilter],
  );

  useEffect(() => {
    if (!token) return;
    void loadChatData(token);
    const eventSource = new EventSource(
      `${API_BASE}/player-chat/stream?token=${encodeURIComponent(token)}`,
    );
    eventSource.onmessage = () => {
      void loadChatData(token);
    };
    return () => eventSource.close();
  }, [token, loadChatData]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch(`${API_BASE}/player-chat/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: loginIdentifier.trim(),
        password: loginPassword,
      }),
    });
    const data = (await res.json()) as {
      playerToken?: string;
      player?: PlayerProfile;
      message?: string;
    };
    if (!res.ok || !data.playerToken || !data.player) {
      if (data.message === 'ACCOUNT_NOT_VERIFIED') {
        setOtpIdentifier(loginIdentifier.trim());
        setAuthMode('VERIFY_OTP');
        setAuthError('Tu cuenta aún no ha sido verificada. Ingresa el código de 6 dígitos.');
      } else {
        setAuthError(typeof data.message === 'string' ? data.message : 'Credenciales inválidas');
      }
      return;
    }
    sessionStorage.setItem('player_chat_token', data.playerToken);
    sessionStorage.setItem('player_chat_profile', JSON.stringify(data.player));
    setToken(data.playerToken);
    setPlayer(data.player);
    setPayHolder(data.player.fullName);
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setOtpInfo(null);
    const res = await fetch(`${API_BASE}/player-chat/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneE164: phoneInput.trim(),
        email: emailInput.trim(),
        idDoc: { type: idDocType, number: idDocNumber.trim() },
        password: regPassword,
        otpChannel,
      }),
    });
    const data = (await res.json()) as {
      verificationRequired?: boolean;
      identifier?: string;
      message?: string;
      devOtpCode?: string;
    };
    if (!res.ok || !data.verificationRequired) {
      setAuthError(
        typeof data.message === 'string'
          ? data.message
          : 'Revisa tus datos (teléfono ej. +584121234567, correo, cédula y clave min 6).',
      );
      return;
    }
    setOtpIdentifier(data.identifier ?? emailInput.trim());
    setOtpInfo(
      data.devOtpCode
        ? `${data.message ?? ''} (Código de prueba local: ${data.devOtpCode})`
        : (data.message ?? 'Ingresa el código de 6 dígitos enviado.'),
    );
    setAuthMode('VERIFY_OTP');
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch(`${API_BASE}/player-chat/verify-otp`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: otpIdentifier,
        code: otpCode.trim(),
      }),
    });
    const data = (await res.json()) as {
      playerToken?: string;
      player?: PlayerProfile;
      message?: string;
    };
    if (!res.ok || !data.playerToken || !data.player) {
      setAuthError(typeof data.message === 'string' ? data.message : 'Código OTP inválido');
      return;
    }
    sessionStorage.setItem('player_chat_token', data.playerToken);
    sessionStorage.setItem('player_chat_profile', JSON.stringify(data.player));
    setToken(data.playerToken);
    setPlayer(data.player);
    setPayHolder(data.player.fullName);
  }

  async function handleSavePaymentMethod(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setPaySavedMsg(null);
    const res = await fetch(`${API_BASE}/player-chat/payment-methods`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        currency: payCurrency,
        method: payMethod,
        holderName: payHolder.trim(),
        bankOrProvider: payBank.trim() || undefined,
        accountOrPhone: payAccount.trim(),
        holderDocId: payDocId.trim() || undefined,
      }),
    });
    if (res.ok) {
      setPaymentMethods((await res.json()) as StoredPaymentMethod[]);
      setPayAccount('');
      setPayBank('');
      setPaySavedMsg('Método de pago guardado de forma segura.');
    }
  }

  async function sendPayload(payload: { content?: string; attachment?: PlayerAttachment }) {
    if (!token) return;
    setSending(true);
    try {
      const res = await fetch(`${API_BASE}/player-chat/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) await loadChatData(token);
    } finally {
      setSending(false);
    }
  }

  async function handleSendText(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    const text = draft.trim();
    setDraft('');
    await sendPayload({ content: text });
  }

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) {
        await sendPayload({
          content: '📎 Comprobante de pago enviado',
          attachment: {
            kind: 'image',
            mimeType: file.type || 'image/jpeg',
            dataUrl,
            fileName: file.name,
          },
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function toggleVoiceRecording() {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (dataUrl) {
            await sendPayload({
              attachment: {
                kind: 'audio',
                mimeType,
                dataUrl,
                fileName: 'nota-de-voz.webm',
              },
            });
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      alert('No se pudo acceder al micrófono. Verifica los permisos del navegador.');
    }
  }

  async function handleLogout() {
    try {
      await fetch(`${API_BASE}/player-chat/logout`, { method: 'POST', credentials: 'include' });
    } catch {
      // ignorar
    }
    sessionStorage.removeItem('player_chat_token');
    sessionStorage.removeItem('player_chat_profile');
    setToken(null);
    setPlayer(null);
  }

  // Pantalla de Acceso Real (Identidad Oficial BETF4)
  if (!token || !player) {
    return (
      <main className="betf4-hero-grid flex min-h-screen flex-col items-center justify-center p-4">
        <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-betf4-border bg-white shadow-betf4-lg">
          <Betf4Ribbon heightClass="h-2" />
          <div className="p-7">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <img
                src="/betf4-logo.svg"
                alt="BETF4"
                className="h-9 w-auto object-contain"
              />
              <h1 className="mt-2 text-lg font-black uppercase tracking-tight text-betf4-navy">
                Taquilla Oficial Online
              </h1>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-betf4-green">
                <ShieldCheck className="h-3.5 w-3.5" />
                Triple Pirámide · Zoológico Activo · Ruletica Millonaria
              </p>
            </div>
          </div>

          {authMode !== 'VERIFY_OTP' && (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-betf4-surface p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('LOGIN');
                  setAuthError(null);
                }}
                className={`rounded-lg py-2 text-xs font-extrabold transition ${
                  authMode === 'LOGIN' ? 'bg-betf4-blue text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Iniciar Sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('REGISTER');
                  setAuthError(null);
                }}
                className={`rounded-lg py-2 text-xs font-extrabold transition ${
                  authMode === 'REGISTER' ? 'bg-betf4-blue text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Crear Cuenta (OTP)
              </button>
            </div>
          )}

          {authMode === 'LOGIN' && (
            <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Correo electrónico o Teléfono (+58)
                </label>
                <input
                  type="text"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="jugador.demo@loterias.local"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Contraseña</label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                />
              </div>
              {authError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {authError}
                </div>
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-betf4-blue py-3 text-sm font-bold text-white shadow-md transition hover:bg-betf4-blueDark"
              >
                Ingresar a la Taquilla
              </button>
            </form>
          )}

          {authMode === 'REGISTER' && (
            <form onSubmit={(e) => void handleRegister(e)}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Nombre</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Carlos"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Apellido</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Pérez"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Teléfono (+58 / +57 / +55)
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+584121234567"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Correo</label>
                  <input
                    type="email"
                    required
                    placeholder="carlos@correo.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Cédula / Documento
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={idDocType}
                      onChange={(e) => setIdDocType(e.target.value as typeof idDocType)}
                      className="w-20 rounded-xl border border-slate-300 bg-slate-50 px-2 py-2 text-xs font-bold text-betf4-navy"
                    >
                      <option value="V">V-</option>
                      <option value="E">E-</option>
                      <option value="P">P-</option>
                      <option value="CC">CC-</option>
                      <option value="CPF">CPF-</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="18456789"
                      value={idDocNumber}
                      onChange={(e) => setIdDocNumber(e.target.value)}
                      className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Crea una contraseña
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Mínimo 6 caracteres"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    ¿Dónde quieres recibir tu código anti-bots (6 dígitos)?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOtpChannel('WHATSAPP')}
                      className={`rounded-xl border py-2 text-xs font-semibold ${
                        otpChannel === 'WHATSAPP'
                          ? 'border-betf4-blue bg-betf4-surfaceAlt text-betf4-navy'
                          : 'border-betf4-border bg-white text-slate-600'
                      }`}
                    >
                      WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => setOtpChannel('EMAIL')}
                      className={`rounded-xl border py-2 text-xs font-semibold ${
                        otpChannel === 'EMAIL'
                          ? 'border-betf4-blue bg-betf4-surfaceAlt text-betf4-navy'
                          : 'border-betf4-border bg-white text-slate-600'
                      }`}
                    >
                      Correo electrónico
                    </button>
                  </div>
                </div>
              </div>

              {authError && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                className="mt-4 w-full rounded-xl bg-betf4-blue py-3 text-sm font-bold text-white shadow-md transition hover:bg-betf4-blueDark"
              >
                Enviar código de verificación
              </button>
            </form>
          )}

          {authMode === 'VERIFY_OTP' && (
            <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
              <div className="rounded-xl border border-betf4-border bg-betf4-surfaceAlt p-3 text-xs text-emerald-900">
                {otpInfo ?? `Ingresa el código de 6 dígitos enviado para verificar tu cuenta (${otpIdentifier}).`}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Código de verificación (6 dígitos)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                  className="w-full rounded-xl border border-betf4-blue px-3.5 py-3 text-center font-mono text-2xl tracking-[0.4em] text-betf4-navy outline-none"
                />
              </div>
              {authError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {authError}
                </div>
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-betf4-blue py-3 text-sm font-bold text-white shadow-md hover:bg-betf4-blueDark"
              >
                Verificar y Entrar
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('LOGIN')}
                className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Volver a Iniciar Sesión
              </button>
            </form>
          )}
          </div>
        </div>
      </main>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Perfil + Logout */}
      <div className="flex items-center justify-between border-b border-betf4-border bg-slate-50 px-4 py-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-bold text-betf4-navy">{player.fullName}</div>
          <div className="text-[11px] text-slate-500">
            {player.phoneE164} {player.idDocDisplay ? `· ${player.idDocDisplay}` : ''}
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          title="Salir"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 border-b border-betf4-border bg-slate-100 p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('TICKETS')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
            activeTab === 'TICKETS' ? 'bg-white text-betf4-blue shadow-sm' : 'text-slate-500'
          }`}
        >
          <Ticket className="h-3.5 w-3.5" />
          Tickets ({tickets.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('PAYMENTS')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
            activeTab === 'PAYMENTS' ? 'bg-white text-betf4-blue shadow-sm' : 'text-slate-500'
          }`}
        >
          <CreditCard className="h-3.5 w-3.5" />
          Mis Pagos
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('RESULTS')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
            activeTab === 'RESULTS' ? 'bg-white text-betf4-blue shadow-sm' : 'text-slate-500'
          }`}
        >
          <Trophy className="h-3.5 w-3.5" />
          Resultados
        </button>
      </div>

      {/* Filtro por lotería + estado de ticket (Solicitudes / Pagados / Cobrados) */}
      {(activeTab === 'TICKETS' || activeTab === 'RESULTS') && (
        <div className="space-y-1.5 border-b border-betf4-border px-3 py-2">
          <div className="flex flex-wrap gap-1">
            {[
              { id: '', label: 'Todas' },
              { id: 'Triple Pirámide de Oro', label: 'Triple Pirámide' },
              { id: 'Zoológico Activo', label: 'Zoológico Activo' },
            ].map((lot) => (
              <button
                key={lot.id || 'all'}
                type="button"
                onClick={() => setLotteryFilter(lot.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  lotteryFilter === lot.id
                    ? 'bg-betf4-blue text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {lot.label}
              </button>
            ))}
          </div>
          {activeTab === 'TICKETS' && (
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1">
              {[
                { id: '', label: 'Todos' },
                { id: 'SOLICITUD', label: 'Solicitudes' },
                { id: 'PAGADO', label: 'Pagados' },
                { id: 'COBRADO', label: 'Cobrados' },
              ].map((st) => (
                <button
                  key={st.id || 'all-st'}
                  type="button"
                  onClick={() => setTicketStatusFilter(st.id)}
                  className={`rounded-md py-1 text-[10px] font-bold transition ${
                    ticketStatusFilter === st.id
                      ? 'bg-white text-betf4-blue shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Contenido del tab */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {activeTab === 'TICKETS' && (
          <div className="space-y-4">
            {tickets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-betf4-border bg-slate-50 p-6 text-center text-xs text-slate-500">
                Aún no tienes tickets impresos en esta lotería. Escribe tu jugada en el chat para emitir tu primer ticket oficial.
              </div>
            ) : (
              tickets.map((t) => (
                <PrintedTicketCard
                  key={t.id}
                  ticketCode={t.ticketCode}
                  lotteryName={t.lotteryName}
                  playMode={t.playMode}
                  drawTime={t.drawTime}
                  numbers={t.numbers}
                  amount={t.amountVes}
                  currency={t.currency}
                  paymentMethod={t.paymentMethod}
                  paymentReference={t.paymentReference}
                  playerName={t.playerName}
                  status={t.status}
                  createdAt={t.createdAt}
                />
              ))
            )}
          </div>
        )}

        {activeTab === 'PAYMENTS' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => void handleSavePaymentMethod(e)}
              className="space-y-2.5 rounded-xl border border-betf4-border bg-slate-50 p-3.5"
            >
              <div className="text-xs font-bold text-betf4-navy">
                Registrar cuenta para jugar y cobrar premios
              </div>

              <div className="grid grid-cols-4 gap-1">
                {(['VES', 'USD', 'COP', 'BRL'] as const).map((cur) => (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setPayCurrency(cur)}
                    className={`rounded-lg py-1.5 text-xs font-bold transition ${
                      payCurrency === cur
                        ? 'bg-betf4-blue text-white'
                        : 'border border-betf4-border bg-white text-slate-600'
                    }`}
                  >
                    {cur}
                  </button>
                ))}
              </div>

              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy"
              >
                {PAYMENT_METHODS_BY_CURRENCY[payCurrency].map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.label}
                  </option>
                ))}
              </select>

              <input
                type="text"
                required
                placeholder="Nombre del titular"
                value={payHolder}
                onChange={(e) => setPayHolder(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy"
              />
              <input
                type="text"
                placeholder="Banco / Plataforma (ej. Banesco, Mercantil, Zelle, Binance)"
                value={payBank}
                onChange={(e) => setPayBank(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy"
              />
              <input
                type="text"
                required
                placeholder={
                  PAYMENT_METHODS_BY_CURRENCY[payCurrency].find((m) => m.code === payMethod)?.hint ??
                  'Teléfono, correo, cuenta o clave PIX'
                }
                value={payAccount}
                onChange={(e) => setPayAccount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy"
              />
              <input
                type="text"
                placeholder="Cédula / Documento del titular (si aplica)"
                value={payDocId}
                onChange={(e) => setPayDocId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-betf4-navy"
              />

              {paySavedMsg && (
                <div className="rounded-lg bg-betf4-surfaceAlt px-2.5 py-1.5 text-[11px] font-semibold text-betf4-navy">
                  {paySavedMsg}
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-lg bg-betf4-blue py-2 text-xs font-bold text-white hover:bg-betf4-blueDark"
              >
                Guardar datos de pago
              </button>
            </form>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">Tus cuentas registradas</div>
              {paymentMethods.length === 0 ? (
                <div className="text-xs text-slate-400">Aún no has guardado métodos de pago.</div>
              ) : (
                paymentMethods.map((pm) => (
                  <div
                    key={pm.id}
                    className="rounded-xl border border-betf4-border bg-white p-2.5 text-xs shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-betf4-navy">{pm.method}</span>
                      <span className="rounded bg-betf4-surfaceAlt px-2 py-0.5 text-[10px] font-bold text-betf4-blue">
                        {pm.currency}
                      </span>
                    </div>
                    <div className="mt-1 text-slate-700">{pm.holderName}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {pm.bankOrProvider ? `${pm.bankOrProvider} · ` : ''}
                      {pm.accountOrPhone}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'RESULTS' && (
          <div className="space-y-2.5">
            {results.length === 0 ? (
              <div className="rounded-xl border border-dashed border-betf4-border bg-slate-50 p-6 text-center text-xs text-slate-500">
                Resultados oficiales de {OFFICIAL_LOTTERIES[0]} y {OFFICIAL_LOTTERIES[1]} disponibles en cuanto se publique el sorteo del día.
              </div>
            ) : (
              results.map((r, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-betf4-border bg-slate-50 p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-betf4-navy">{r.lottery}</div>
                    <div className="text-[11px] text-slate-500">
                      {r.drawTime} · {r.date}
                    </div>
                  </div>
                  <div className="rounded-lg bg-betf4-blue px-3 py-1.5 font-mono text-sm font-black text-white">
                    {r.result}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <main className="flex h-screen w-full overflow-hidden bg-slate-100">
      {/* Sidebar fija en PC (estilo WhatsApp Web / Telegram Desktop) */}
      <aside className="hidden w-[380px] shrink-0 border-r border-betf4-border lg:block">
        {sidebarContent}
      </aside>

      {/* Drawer móvil */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="relative flex w-full max-w-sm flex-col bg-white shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className="absolute right-3 top-3 z-10 rounded-full bg-slate-100 p-1.5 text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
          <div
            className="flex-1 bg-slate-900/40"
            onClick={() => setMobileDrawerOpen(false)}
          />
        </div>
      )}

      {/* Columna principal del Chat (Identidad BETF4) */}
      <section className="flex flex-1 flex-col bg-betf4-surface">
        <Betf4Ribbon heightClass="h-1.5" />
        <header className="flex items-center justify-between bg-betf4-navy px-4 py-3 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-9 items-center justify-center rounded-full bg-white px-2.5 shadow-sm">
              <img src="/betf4-logo.svg" alt="BETF4" className="h-5 w-auto object-contain" />
            </div>
            <div>
              <div className="text-sm font-extrabold leading-tight">
                Taquilla Oficial · Triple Pirámide, Zoológico & Ruletica
              </div>
              <div className="text-[11px] font-medium text-betf4-yellow">
                En línea 24/7 · Bs, USD (Zelle/Binance), COP y BRL
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setActiveTab('TICKETS');
                setMobileDrawerOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Ticket className="h-3.5 w-3.5" />
              Tickets ({tickets.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('PAYMENTS');
                setMobileDrawerOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              <CreditCard className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4 lg:px-10">
          {messages.map((m) => {
            const isPlayer = m.direction === 'INBOUND';
            return (
              <div
                key={m.id}
                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm lg:max-w-[65%] ${
                  isPlayer
                    ? 'self-end rounded-tr-sm bg-[#d9fdd3] text-betf4-navy'
                    : 'self-start rounded-tl-sm bg-white text-betf4-navy'
                }`}
              >
                {m.attachment?.kind === 'image' && (
                  <img
                    src={m.attachment.dataUrl}
                    alt="Comprobante"
                    className="mb-1.5 max-h-64 rounded-lg object-contain"
                  />
                )}
                {m.attachment?.kind === 'audio' && (
                  <audio controls src={m.attachment.dataUrl} className="mb-1 h-9 w-56" />
                )}
                {m.content && <div className="whitespace-pre-line leading-relaxed">{m.content}</div>}
                <div className="mt-1 text-right text-[10px] text-slate-500">
                  {new Date(m.createdAt).toLocaleTimeString('es-VE', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Panel desplegable de Datos Oficiales donde Pagar (con botón Copiar 1-clic) */}
        {showOfficialPayInfo && (
          <div className="border-t border-betf4-border bg-white px-4 py-3 shadow-inner">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-betf4-navy">
                  Datos Oficiales para Pagar (Toca Copiar)
                </div>
                <div className="text-[10px] text-amber-700">
                  Nota: La captura de pantalla sirve como respaldo; todo pago se valida directamente en banco.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowOfficialPayInfo(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {officialPayAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-betf4-border bg-slate-50 p-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-betf4-navy">{acc.title}</div>
                    <div className="truncate font-mono text-[11px] text-slate-600">
                      {acc.details}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyPayAccount(acc.id, acc.copyText)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-betf4-blue px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-betf4-blueDark"
                  >
                    {copiedId === acc.id ? (
                      <>
                        <Check className="h-3 w-3" /> Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copiar
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Formulario formal obligatorio de Reportar Pago (Referencia + Banco + Monto + Captura) */}
        {showReportPayment && (
          <form
            onSubmit={(e) => void handleSubmitPaymentReport(e)}
            className="border-t border-sky-200 bg-white px-4 py-3 shadow-inner"
          >
            <div className="mb-2 flex items-center justify-between">
              <div className="text-xs font-bold text-betf4-navy">
                Reportar Pago Realizado (Verificación Bancaria)
              </div>
              <button
                type="button"
                onClick={() => setShowReportPayment(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <select
                value={repCurrency}
                onChange={(e) => {
                  const cur = e.target.value as 'VES' | 'USD' | 'COP' | 'BRL';
                  setRepCurrency(cur);
                  setRepMethod(PAYMENT_METHODS_BY_CURRENCY[cur][0]!.code);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold"
              >
                <option value="VES">VES (Bs.)</option>
                <option value="USD">USD ($)</option>
                <option value="COP">COP ($)</option>
                <option value="BRL">BRL (R$)</option>
              </select>
              <select
                value={repMethod}
                onChange={(e) => setRepMethod(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                {PAYMENT_METHODS_BY_CURRENCY[repCurrency].map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                required
                placeholder={`Monto (${repCurrency})`}
                value={repAmount}
                onChange={(e) => setRepAmount(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Nro. de Referencia"
                value={repRef}
                onChange={(e) => setRepRef(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Banco / Titular emisor"
                value={repBank}
                onChange={(e) => setRepBank(e.target.value)}
                className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="file"
                required
                accept="image/jpeg,image/png,image/webp"
                onChange={handleReportFileChange}
                className="col-span-2 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-xs"
              />
            </div>
            {repStatusMsg && (
              <div className="mt-2 text-xs font-semibold text-rose-600">{repStatusMsg}</div>
            )}
            <button
              type="submit"
              className="mt-2.5 w-full rounded-lg bg-sky-600 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              Enviar Reporte de Pago para Verificación
            </button>
          </form>
        )}

        {/* Barra de acciones rápidas encima del compositor */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-betf4-border bg-white px-4 py-2">
          <button
            type="button"
            onClick={() => {
              setShowOfficialPayInfo((v) => !v);
              setShowReportPayment(false);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-betf4-border bg-betf4-surfaceAlt px-3 py-1 text-[11px] font-bold text-betf4-navy hover:bg-betf4-surfaceAlt"
          >
            <Copy className="h-3 w-3" />
            Datos para Pagar
          </button>
          <button
            type="button"
            onClick={() => {
              setShowReportPayment((v) => !v);
              setShowOfficialPayInfo(false);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-100"
          >
            <ImagePlus className="h-3 w-3" />
            Reportar Pago (Ref + Captura)
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('PAYMENTS');
              setMobileDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-betf4-border bg-slate-50 px-3 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
          >
            <CreditCard className="h-3 w-3" />
            Mis Datos de Pago
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSendText(e)}
          className="flex items-center gap-2.5 border-t border-betf4-border bg-[#f0f2f5] px-4 py-3"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleImageUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Enviar imagen / comprobante de pago"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm transition hover:text-betf4-blue"
          >
            <ImagePlus className="h-5 w-5" />
          </button>

          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Escribe tu jugada, envía nota de voz o sube tu comprobante..."
            className="flex-1 rounded-full border border-betf4-border bg-white px-4 py-2.5 text-sm text-betf4-navy outline-none focus:border-betf4-blue"
          />

          {draft.trim().length > 0 ? (
            <button
              type="submit"
              disabled={sending}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-betf4-blue text-white shadow-sm hover:bg-betf4-blueDark"
            >
              <Send className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void toggleVoiceRecording()}
              title={recording ? 'Detener y enviar nota de voz' : 'Grabar nota de voz'}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition ${
                recording ? 'animate-pulse bg-rose-600' : 'bg-betf4-blue hover:bg-betf4-blueDark'
              }`}
            >
              {recording ? <Square className="h-4 w-4" /> : <Mic className="h-5 w-5" />}
            </button>
          )}
        </form>
      </section>
    </main>
  );
}
