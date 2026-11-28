'use client';

import Link from 'next/link';
import { Montserrat } from 'next/font/google';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  CreditCard,
  Database,
  Globe2,
  Instagram,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
});

export default function PresentacionPage() {
  return (
    <div
      className={`${montserrat.className} min-h-screen bg-[#ffffff] text-[#0b0d12] antialiased selection:bg-[#1454f5] selection:text-white`}
    >
      {/* HEADER MINIMALISTA IN AGENCIA */}
      <header className="sticky top-0 z-30 border-b border-[#e3e6ee] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 sm:px-10">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0b0d12] text-[11px] font-black text-white">
              CL
            </span>
            <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#0b0d12]">
              CRM · Complemento Betf4
            </span>
          </div>

          <nav className="hidden items-center gap-8 text-xs font-semibold text-[#5b6070] md:flex">
            <a href="#arquitectura" className="transition hover:text-[#0b0d12]">
              Cómo se conecta
            </a>
            <a href="#ahorro" className="transition hover:text-[#0b0d12]">
              Ahorro real
            </a>
            <a href="#clientes" className="transition hover:text-[#0b0d12]">
              0 clientes perdidos
            </a>
            <a href="#roadmap" className="transition hover:text-[#0b0d12]">
              Fases
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/play-chat"
              className="hidden rounded-full border border-[#e3e6ee] px-4 py-2 text-xs font-bold text-[#0b0d12] transition hover:border-[#0b0d12] sm:inline-flex"
            >
              Taquilla
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0b0d12] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1454f5]"
            >
              Entrar al CRM
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* 1. HERO VISUAL Y DIRECTO (CERO PÁRRAFOS LARGOS) */}
      <section className="mx-auto max-w-7xl px-6 pb-16 pt-16 sm:px-10 sm:pt-24">
        <div className="mx-auto max-w-5xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#e3e6ee] bg-[#f4f5f8] px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#5b6070]">
            <span className="h-2 w-2 rounded-full bg-[#1454f5]" />
            Complemento comercial que nutre a Betf4
          </span>

          <h1 className="mt-7 text-[clamp(38px,6.8vw,92px)] font-extrabold leading-[0.96] tracking-[-0.055em] text-[#0b0d12]">
            <span className="block">Ni un cliente perdido.</span>
            <span className="mt-1 block text-[#1454f5]">
              Todo conectado a{' '}
              <span className="relative inline-block">
                Betf4.
                <svg
                  aria-hidden="true"
                  viewBox="0 0 260 22"
                  preserveAspectRatio="none"
                  className="absolute -bottom-[0.12em] left-0 h-[0.16em] w-full overflow-visible"
                >
                  <path
                    d="M4 15 C 65 4, 165 2, 256 12"
                    fill="none"
                    stroke="#1454f5"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </span>
          </h1>

          <p className="mx-auto mt-7 max-w-xl text-sm font-medium text-[#5b6070] sm:text-base">
            Atiende, cobra, reactiva a los clientes de siempre y capta nuevos las 24 horas. Sin pagar licencias SaaS.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/login"
              className="group inline-flex min-h-[54px] items-center gap-4 rounded-full bg-[#1454f5] py-2 pl-7 pr-2.5 text-sm font-semibold text-white shadow-[0_18px_40px_-18px_rgba(20,84,245,0.8)] transition hover:bg-[#0a2f9e]"
            >
              <span>Ver Demo CRM</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1454f5] transition group-hover:scale-105">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
            <Link
              href="/play-chat"
              className="inline-flex min-h-[54px] items-center gap-2 rounded-full border border-[#e3e6ee] bg-white px-7 text-sm font-semibold text-[#0b0d12] transition hover:border-[#0b0d12]"
            >
              Probar Taquilla Online
            </Link>
          </div>
        </div>

        {/* 4 CIFRAS GIGANTES ESCANEABLES EN 2 SEGUNDOS */}
        <div className="mt-16 grid grid-cols-2 divide-y divide-[#e3e6ee] border-y border-[#e3e6ee] lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {[
            { big: '$17,700+', sub: 'Ahorro real al año' },
            { big: '24/7', sub: 'Atención IA en < 3 seg' },
            { big: '5 Canales', sub: 'Web · TG · WA · IG · Email' },
            { big: '4 Monedas', sub: 'VES · USD · COP · BRL' },
          ].map((k) => (
            <div key={k.sub} className="px-6 py-7">
              <div className="text-3xl font-black tracking-[-0.04em] text-[#0b0d12] sm:text-4xl">
                {k.big}
              </div>
              <div className="mt-1.5 text-xs font-semibold text-[#5b6070]">{k.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* BANDA AZUL IN AGENCIA */}
      <div className="bg-[#1454f5] py-4 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-6 gap-y-2 px-6 text-xs font-bold sm:text-sm">
          {[
            'Triple Pirámide de Oro',
            'Zoológico Activo',
            'Ruletica Millonaria',
            'Clientes de siempre en Betf4',
            'Nuevos clientes 24/7',
            'Cierre Diario Automático',
          ].map((label, i) => (
            <span key={label} className="inline-flex items-center gap-6">
              {i > 0 && <span className="text-white/45">✦</span>}
              <span>{label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* 2. DIAGRAMA VISUAL: CÓMO SE CONECTA TODO Y NUTRE A BETF4 */}
      <section id="arquitectura" className="bg-[#f4f5f8] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#1454f5]">
                01 · Arquitectura Visual
              </p>
              <h2 className="mt-3 text-3xl font-extrabold leading-[1.02] tracking-[-0.045em] text-[#0b0d12] sm:text-5xl">
                Un ecosistema que nutre a Betf4.
              </h2>
            </div>
            <p className="max-w-sm text-xs font-semibold text-[#5b6070] sm:text-sm">
              No reemplaza lo que ya funciona: captura cada chat, organiza al cliente y registra todo directo hacia Betf4.
            </p>
          </div>

          {/* DIAGRAMA DE 3 COLUMNAS CONECTADAS */}
          <div className="mt-12 grid grid-cols-1 items-center gap-6 lg:grid-cols-11">
            {/* COLUMNA 1: CANALES DE ENTRADA */}
            <div className="space-y-3 lg:col-span-3">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#5b6070]">
                Entran clientes (Nuevos + Fijos)
              </div>
              {[
                { icon: Smartphone, name: 'Taquilla Online Web', sub: 'Propia · 0% baneos' },
                { icon: Send, name: 'Telegram Bot', sub: 'Ventas 24/7 · $0' },
                { icon: MessageCircle, name: 'WhatsApp Oficial', sub: 'Soporte y reactivación' },
                { icon: Instagram, name: 'Instagram / Facebook', sub: 'Tráfico orgánico y DMs' },
                { icon: Mail, name: 'Correo & Campañas', sub: 'OTP · Resultados · Promo' },
              ].map((ch) => {
                const Icon = ch.icon;
                return (
                  <div
                    key={ch.name}
                    className="flex items-center gap-3 rounded-2xl border border-[#e3e6ee] bg-white px-4 py-3 shadow-sm"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e8eefe] text-[#1454f5]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#0b0d12]">{ch.name}</div>
                      <div className="truncate text-[11px] text-[#5b6070]">{ch.sub}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* FLECHA VISUAL 1 */}
            <div className="flex justify-center lg:col-span-1">
              <div className="flex h-10 w-10 rotate-90 items-center justify-center rounded-full bg-[#1454f5] text-white shadow-md lg:rotate-0">
                <ArrowRight className="h-5 w-5" />
              </div>
            </div>

            {/* COLUMNA 2: CEREBRO CENTRAL (NUESTRO CRM + IA) */}
            <div className="rounded-[28px] bg-[#07090f] p-7 text-white shadow-2xl lg:col-span-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#1454f5] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-white">
                <Bot className="h-3.5 w-3.5" />
                Motor CRM + IA 24/7
              </div>

              <h3 className="mt-4 text-xl font-extrabold tracking-[-0.03em]">
                Todo pasa por aquí.
              </h3>

              <div className="mt-5 space-y-2.5 text-xs">
                {[
                  '1 sola bandeja para todos los canales',
                  'Agente IA responde en < 3 seg con horarios reales',
                  'Bloquea sorteos cerrados y refs duplicadas',
                  'Verifica pagos (VES, USD, COP, BRL)',
                  'Pipeline automático: 0 clientes olvidados',
                ].map((line) => (
                  <div
                    key={line}
                    className="flex items-center gap-2.5 rounded-xl bg-white/[0.06] px-3 py-2.5 font-semibold text-white/90"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7fa2ff]" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* FLECHA VISUAL 2 */}
            <div className="flex justify-center lg:col-span-1">
              <div className="flex h-10 w-10 rotate-90 items-center justify-center rounded-full bg-[#1454f5] text-white shadow-md lg:rotate-0">
                <ArrowRight className="h-5 w-5" />
              </div>
            </div>

            {/* COLUMNA 3: SALIDA A BETF4 + DIRECCIÓN */}
            <div className="space-y-4 lg:col-span-3">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#5b6070]">
                Nutre y reporta en automático
              </div>

              <div className="rounded-2xl border-2 border-[#1454f5] bg-white p-5 shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1454f5] text-white">
                    <Database className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-black text-[#0b0d12]">Sistema Betf4</div>
                    <div className="text-[11px] font-semibold text-[#1454f5]">
                      Sincronización directa (API)
                    </div>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5 text-xs font-medium text-[#5b6070]">
                  <div>• Jugadores fijos + nuevos registrados</div>
                  <div>• Tickets oficiales y estados de pago</div>
                  <div>• Historial de jugadas y premios</div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#e3e6ee] bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0b0d12] text-white">
                    <TrendingUp className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-black text-[#0b0d12]">Cierre Diario</div>
                    <div className="text-[11px] font-semibold text-[#5b6070]">
                      Cada noche por TG / WA / Email
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                  <span className="rounded-full bg-[#f4f5f8] px-2.5 py-1 text-[#0b0d12]">Dueño</span>
                  <span className="rounded-full bg-[#f4f5f8] px-2.5 py-1 text-[#0b0d12]">
                    Administradora
                  </span>
                  <span className="rounded-full bg-[#e8eefe] px-2.5 py-1 text-[#1454f5]">
                    Contabilidad (CSV)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2B. VISUAL SVG: NUESTRO CHAT PROPIO (ANTI-BLOQUEOS WA) + CONEXIÓN CON TODAS LAS REDES */}
      <section className="mx-auto max-w-7xl px-6 py-20 sm:px-10 sm:py-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Izquierda: Por qué creamos el Chat Propio + Visual SVG del Chat Interno */}
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#e8eefe] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#1454f5]">
              Anti-bloqueos WhatsApp
            </span>
            <h2 className="mt-4 text-3xl font-extrabold leading-[1.03] tracking-[-0.045em] text-[#0b0d12] sm:text-4xl">
              Creamos nuestro propio Chat Taquilla.
            </h2>
            <p className="mt-3 text-sm font-medium text-[#5b6070]">
              WhatsApp bloquea números de loterías. Con nuestra Taquilla Web propia el cliente chatea, paga y ve su ticket impreso sin que Meta pueda tumbarnos la operación.
            </p>

            {/* MOCKUP SVG DEL CHAT INTERNO PROPIO */}
            <div className="mt-7 overflow-hidden rounded-[28px] border border-[#e3e6ee] bg-[#f4f5f8] p-4 sm:p-6">
              <svg
                viewBox="0 0 540 370"
                className="h-auto w-full drop-shadow-[0_20px_40px_rgba(11,13,18,0.10)]"
                role="img"
                aria-label="Mockup del Chat Interno Propio Taquilla Online"
              >
                {/* Marco ventana */}
                <rect x="8" y="8" width="524" height="354" rx="22" fill="#ffffff" stroke="#e3e6ee" strokeWidth="2" />
                {/* Barra superior */}
                <path d="M8 30 C8 17.8 17.8 8 30 8 H510 C522.2 8 532 17.8 532 30 V62 H8 Z" fill="#0b0d12" />
                <circle cx="34" cy="35" r="12" fill="#1454f5" />
                <text x="34" y="39" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">
                  IA
                </text>
                <text x="56" y="32" fill="#ffffff" fontSize="12" fontWeight="800">
                  Taquilla Oficial Online
                </text>
                <circle cx="60" cy="45" r="3.5" fill="#22c55e" />
                <text x="69" y="48" fill="#9db8ff" fontSize="9.5" fontWeight="600">
                  En línea 24/7 · Sesión 30 días · 0% bloqueos
                </text>
                <rect x="406" y="22" width="110" height="24" rx="12" fill="#1454f5" />
                <text x="461" y="37" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">
                  Tickets · Pagos
                </text>

                {/* Panel lateral izquierdo (Tickets y Dónde Pagar) */}
                <rect x="8" y="62" width="166" height="300" fill="#f4f5f8" />
                <line x1="174" y1="62" x2="174" y2="362" stroke="#e3e6ee" strokeWidth="1.5" />

                {/* Mini Ticket Térmico */}
                <rect x="20" y="78" width="142" height="148" rx="12" fill="#ffffff" stroke="#e3e6ee" strokeWidth="1.5" />
                <text x="91" y="97" textAnchor="middle" fill="#5b6070" fontSize="8" fontWeight="700">
                  TICKET OFICIAL
                </text>
                <text x="91" y="112" textAnchor="middle" fill="#0b0d12" fontSize="10.5" fontWeight="900">
                  TRIPLE PIRÁMIDE
                </text>
                <rect x="49" y="120" width="84" height="16" rx="8" fill="#e8eefe" />
                <text x="91" y="131" textAnchor="middle" fill="#1454f5" fontSize="8.5" fontWeight="800">
                  PAGADO · #TK-482
                </text>
                <line x1="30" y1="146" x2="152" y2="146" stroke="#e3e6ee" strokeDasharray="3 3" />
                <text x="32" y="164" fill="#5b6070" fontSize="8.5" fontWeight="600">
                  Jugada:
                </text>
                <text x="150" y="164" textAnchor="end" fill="#0b0d12" fontSize="9.5" fontWeight="800">
                  452 (9:45 PM)
                </text>
                <text x="32" y="182" fill="#5b6070" fontSize="8.5" fontWeight="600">
                  Monto:
                </text>
                <text x="150" y="182" textAnchor="end" fill="#1454f5" fontSize="9.5" fontWeight="900">
                  Bs. 200,00
                </text>
                {/* Código de barras decorativo */}
                <g fill="#0b0d12" opacity="0.85">
                  <rect x="36" y="196" width="2" height="18" />
                  <rect x="41" y="196" width="4" height="18" />
                  <rect x="48" y="196" width="2" height="18" />
                  <rect x="53" y="196" width="3" height="18" />
                  <rect x="60" y="196" width="5" height="18" />
                  <rect x="68" y="196" width="2" height="18" />
                  <rect x="74" y="196" width="4" height="18" />
                  <rect x="81" y="196" width="2" height="18" />
                  <rect x="87" y="196" width="3" height="18" />
                  <rect x="94" y="196" width="5" height="18" />
                  <rect x="103" y="196" width="2" height="18" />
                  <rect x="109" y="196" width="4" height="18" />
                  <rect x="116" y="196" width="2" height="18" />
                  <rect x="122" y="196" width="5" height="18" />
                  <rect x="131" y="196" width="3" height="18" />
                  <rect x="138" y="196" width="4" height="18" />
                </g>

                {/* Botones rápidos del panel */}
                <rect x="20" y="240" width="142" height="32" rx="10" fill="#ffffff" stroke="#e3e6ee" />
                <text x="91" y="259" textAnchor="middle" fill="#0b0d12" fontSize="9.5" fontWeight="700">
                  Copiar Pago Móvil / Zelle
                </text>
                <rect x="20" y="280" width="142" height="32" rx="10" fill="#1454f5" />
                <text x="91" y="299" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800">
                  Reportar Pago + Captura
                </text>
                <rect x="20" y="320" width="142" height="28" rx="10" fill="#e8eefe" />
                <text x="91" y="337" textAnchor="middle" fill="#1454f5" fontSize="9" fontWeight="700">
                  Resultados en vivo
                </text>

                {/* Área de conversación derecha */}
                {/* Mensaje jugador */}
                <rect x="266" y="82" width="248" height="46" rx="14" fill="#1454f5" />
                <text x="280" y="101" fill="#ffffff" fontSize="10" fontWeight="600">
                  Quiero jugar el 452 en Triple Pirámide
                </text>
                <text x="280" y="116" fill="#dbeafe" fontSize="9.5" fontWeight="600">
                  para las 9:45 PM por 200 Bs
                </text>

                {/* Respuesta Agente IA */}
                <rect x="190" y="142" width="286" height="84" rx="14" fill="#f4f5f8" stroke="#e3e6ee" />
                <text x="204" y="160" fill="#1454f5" fontSize="8.5" fontWeight="800">
                  AGENTE IA · RESPUESTA EN 2 SEG
                </text>
                <text x="204" y="177" fill="#0b0d12" fontSize="10" fontWeight="700">
                  ¡Listo Sr. Carlos! Solicitud #TK-482 montada.
                </text>
                <text x="204" y="193" fill="#5b6070" fontSize="9.5" fontWeight="500">
                  Horario 9:45 PM verificado abierto. Toca
                </text>
                <text x="204" y="208" fill="#5b6070" fontSize="9.5" fontWeight="500">
                  &quot;Reportar Pago&quot; para validar y emitir tu ticket.
                </text>

                {/* Comprobante enviado */}
                <rect x="292" y="240" width="222" height="52" rx="14" fill="#e8eefe" stroke="#1454f5" strokeWidth="1" />
                <rect x="304" y="250" width="32" height="32" rx="8" fill="#1454f5" />
                <text x="320" y="270" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">
                  IMG
                </text>
                <text x="346" y="263" fill="#0b0d12" fontSize="9.5" fontWeight="800">
                  Pago Móvil · Ref #884920
                </text>
                <text x="346" y="278" fill="#1454f5" fontSize="9" fontWeight="700">
                  Verificado → Ticket PAGADO
                </text>

                {/* Input inferior */}
                <rect x="190" y="312" width="278" height="34" rx="17" fill="#f4f5f8" stroke="#e3e6ee" />
                <text x="206" y="332" fill="#5b6070" fontSize="9.5">
                  Escribe tu jugada, envía nota de voz o foto...
                </text>
                <circle cx="496" cy="329" r="17" fill="#0b0d12" />
                <path d="M491 329 H501 M497 324 L502 329 L497 334" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          {/* Derecha: Visual SVG de Conexión Total con Todas las Redes */}
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#f4f5f8] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#0b0d12]">
              Omnicanalidad Total
            </span>
            <h2 className="mt-4 text-3xl font-extrabold leading-[1.03] tracking-[-0.045em] text-[#0b0d12] sm:text-4xl">
              Todas las redes en un solo CRM.
            </h2>
            <p className="mt-3 text-sm font-medium text-[#5b6070]">
              Si mañana bloquean un WhatsApp o restringen un Instagram, el cliente ya está guardado en nuestro CRM y sigue jugando por Web, Telegram o Correo sin perder ventas.
            </p>

            {/* DIAGRAMA SVG RADIAL DE CONEXIÓN OMNICANAL */}
            <div className="mt-7 overflow-hidden rounded-[28px] bg-[#07090f] p-4 sm:p-6">
              <svg
                viewBox="0 0 540 370"
                className="h-auto w-full"
                role="img"
                aria-label="Diagrama SVG de conexión omnicanal con todas las redes y Betf4"
              >
                {/* Grilla sutil de fondo */}
                <defs>
                  <pattern id="inGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="1" fill="rgba(255,255,255,0.08)" />
                  </pattern>
                </defs>
                <rect width="540" height="370" rx="20" fill="url(#inGrid)" />

                {/* Líneas de conexión izquierda → centro */}
                <g stroke="#1454f5" strokeWidth="2" strokeDasharray="5 5" fill="none" opacity="0.85">
                  <path d="M148 56 C 200 56, 200 185, 240 185" />
                  <path d="M148 118 C 195 118, 200 185, 240 185" />
                  <path d="M148 185 L 240 185" />
                  <path d="M148 252 C 195 252, 200 185, 240 185" />
                  <path d="M148 314 C 200 314, 200 185, 240 185" />
                </g>

                {/* Líneas centro → derecha (Betf4 + Dirección) */}
                <g stroke="#7fa2ff" strokeWidth="2.2" fill="none">
                  <path d="M350 175 C 385 175, 385 115, 412 115" />
                  <path d="M350 195 C 385 195, 385 255, 412 255" />
                </g>

                {/* 5 Nodos Izquierda (Redes y Canales) */}
                {[
                  { y: 36, label: 'Chat Propio Web', sub: '0% bloqueos', accent: '#1454f5' },
                  { y: 98, label: 'WhatsApp', sub: 'Cloud API / Soporte', accent: '#22c55e' },
                  { y: 165, label: 'Instagram DM', sub: 'Business Login', accent: '#e1306c' },
                  { y: 232, label: 'Facebook / FB', sub: 'Messenger + Ads', accent: '#3b82f6' },
                  { y: 294, label: 'Telegram + Email', sub: 'Bot 24/7 + Campañas', accent: '#38bdf8' },
                ].map((node) => (
                  <g key={node.label}>
                    <rect
                      x="18"
                      y={node.y}
                      width="130"
                      height="42"
                      rx="12"
                      fill="#111624"
                      stroke="rgba(255,255,255,0.14)"
                    />
                    <circle cx="34" cy={node.y + 21} r="5" fill={node.accent} />
                    <text x="46" y={node.y + 18} fill="#ffffff" fontSize="10" fontWeight="800">
                      {node.label}
                    </text>
                    <text x="46" y={node.y + 31} fill="#94a3b8" fontSize="8.5" fontWeight="600">
                      {node.sub}
                    </text>
                  </g>
                ))}

                {/* Nodo Central: CRM + IA */}
                <rect
                  x="236"
                  y="132"
                  width="116"
                  height="106"
                  rx="22"
                  fill="#1454f5"
                />
                <text x="294" y="166" textAnchor="middle" fill="#dbeafe" fontSize="8.5" fontWeight="800">
                  1 SOLA BANDEJA
                </text>
                <text x="294" y="188" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900">
                  CRM + IA
                </text>
                <text x="294" y="207" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="600">
                  24/7 · Anti-Fraude
                </text>
                <text x="294" y="222" textAnchor="middle" fill="#dbeafe" fontSize="8.5" fontWeight="600">
                  Base Propia
                </text>

                {/* Nodo Derecha Superior: BETF4 */}
                <rect
                  x="412"
                  y="68"
                  width="112"
                  height="94"
                  rx="18"
                  fill="#ffffff"
                />
                <text x="468" y="96" textAnchor="middle" fill="#1454f5" fontSize="8.5" fontWeight="800">
                  NUTRE A
                </text>
                <text x="468" y="118" textAnchor="middle" fill="#0b0d12" fontSize="15" fontWeight="900">
                  BETF4
                </text>
                <text x="468" y="136" textAnchor="middle" fill="#5b6070" fontSize="8.5" fontWeight="600">
                  Fijos + Nuevos
                </text>
                <text x="468" y="150" textAnchor="middle" fill="#5b6070" fontSize="8.5" fontWeight="600">
                  Tickets y Saldos
                </text>

                {/* Nodo Derecha Inferior: DIRECCIÓN */}
                <rect
                  x="412"
                  y="208"
                  width="112"
                  height="94"
                  rx="18"
                  fill="#111624"
                  stroke="#7fa2ff"
                  strokeWidth="1.5"
                />
                <text x="468" y="236" textAnchor="middle" fill="#7fa2ff" fontSize="8.5" fontWeight="800">
                  CIERRE DIARIO
                </text>
                <text x="468" y="257" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="900">
                  Dirección
                </text>
                <text x="468" y="274" textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontWeight="600">
                  Dueño · Admin
                </text>
                <text x="468" y="288" textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontWeight="600">
                  Contabilidad CSV
                </text>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* 3. AHORRO REAL Y CONCRETO (SIN SIMULADOR, CON 2 OPERADORES A $500 + SAAS + EMAIL) */}
      <section id="ahorro" className="mx-auto max-w-7xl px-6 py-20 sm:px-10 sm:py-24">
        <div className="max-w-3xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#1454f5]">
            02 · Ahorro Real Anual
          </p>
          <h2 className="mt-3 text-3xl font-extrabold leading-[1.02] tracking-[-0.045em] text-[#0b0d12] sm:text-5xl">
            De $18,000+ al año a menos de $360 al año.
          </h2>
        </div>

        {/* BLOQUE VISUAL DE COSTOS EVITADOS */}
        <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Izquierda: Los 3 gastos que eliminamos */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-8">
            <div className="flex flex-col justify-between rounded-[24px] border border-[#e3e6ee] bg-[#f4f5f8] p-6">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#5b6070]">
                  2 Operadores 24/7
                </div>
                <div className="mt-3 text-3xl font-black tracking-[-0.04em] text-[#0b0d12]">
                  $12,000
                </div>
                <div className="text-xs font-bold text-[#5b6070]">USD / año</div>
              </div>
              <div className="mt-5 border-t border-[#e3e6ee] pt-3 text-xs font-semibold text-[#5b6070]">
                2 personas × $500/mes promedio cubriendo chats repetitivos.
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-[24px] border border-[#e3e6ee] bg-[#f4f5f8] p-6">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#5b6070]">
                  CRM + Bots SaaS
                </div>
                <div className="mt-3 text-3xl font-black tracking-[-0.04em] text-[#0b0d12]">
                  $3,564+
                </div>
                <div className="text-xs font-bold text-[#5b6070]">USD / año</div>
              </div>
              <div className="mt-5 border-t border-[#e3e6ee] pt-3 text-xs font-semibold text-[#5b6070]">
                GoHighLevel ($297/mes) + conectores. Sin reglas de loterías.
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-[24px] border border-[#e3e6ee] bg-[#f4f5f8] p-6">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#5b6070]">
                  Email + Extras
                </div>
                <div className="mt-3 text-3xl font-black tracking-[-0.04em] text-[#0b0d12]">
                  $2,160
                </div>
                <div className="text-xs font-bold text-[#5b6070]">USD / año</div>
              </div>
              <div className="mt-5 border-t border-[#e3e6ee] pt-3 text-xs font-semibold text-[#5b6070]">
                Email marketing ($80–$150/mes) + reportes + formularios.
              </div>
            </div>
          </div>

          {/* Derecha: Gran Total Ahorrado */}
          <div className="flex flex-col justify-between rounded-[28px] bg-[#1454f5] p-7 text-white shadow-[0_24px_60px_-20px_rgba(20,84,245,0.55)] lg:col-span-4">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/75">
                Ahorro anual directo
              </div>
              <div className="mt-3 text-4xl font-black tracking-[-0.04em] text-white sm:text-5xl">
                $17,724
                <span className="ml-1.5 text-base font-bold text-white/75">USD</span>
              </div>
              <div className="mt-2 text-xs font-semibold text-white/85">
                vs solo ~$25–$30 USD/mes de costo propio:
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                <span className="rounded-full bg-white/15 px-2.5 py-1">VPS Contabo ~$7</span>
                <span className="rounded-full bg-white/15 px-2.5 py-1">API IA ~$15</span>
                <span className="rounded-full bg-white/15 px-2.5 py-1">Correos SES ~$3</span>
              </div>
            </div>
            <div className="mt-6 border-t border-white/20 pt-4 text-xs font-extrabold text-white">
              + Ventas recuperadas que antes se perdían por demora.
            </div>
          </div>
        </div>
      </section>

      {/* 4. DOBLE PROPÓSITO: CLIENTES DE SIEMPRE EN BETF4 + NUEVOS (0 CLIENTES PERDIDOS) */}
      <section id="clientes" className="bg-[#07090f] py-20 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <div className="max-w-3xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#7fa2ff]">
              03 · Crecimiento Comercial
            </p>
            <h2 className="mt-3 text-3xl font-extrabold leading-[1.02] tracking-[-0.045em] text-white sm:text-5xl">
              No es solo vender loterías.
              <span className="block text-[#7fa2ff]">Es no volver a perder un cliente.</span>
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Tarjeta A: Clientes de siempre */}
            <div className="rounded-[28px] border border-white/10 bg-white/[0.04] p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1454f5] text-white">
                <UserCheck className="h-6 w-6" />
              </div>
              <h3 className="mt-6 text-2xl font-extrabold tracking-[-0.03em] text-white">
                Clientes de siempre en Betf4
              </h3>
              <div className="mt-5 space-y-3 text-sm font-medium text-white/80">
                <div className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-[#7fa2ff]" />
                  <span>Historial completo de cada jugador y sus loterías favoritas</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-[#7fa2ff]" />
                  <span>Reactivación automática por WhatsApp, Telegram y Correo</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-[#7fa2ff]" />
                  <span>Sesión guardada 30 días: entra y juega en segundos</span>
                </div>
              </div>
            </div>

            {/* Tarjeta B: Clientes nuevos */}
            <div className="rounded-[28px] border border-white/10 bg-white/[0.04] p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#0b0d12]">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="mt-6 text-2xl font-extrabold tracking-[-0.03em] text-white">
                Captación de clientes nuevos 24/7
              </h3>
              <div className="mt-5 space-y-3 text-sm font-medium text-white/80">
                <div className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-[#7fa2ff]" />
                  <span>Todo lead que escribe entra directo al Pipeline Kanban</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-[#7fa2ff]" />
                  <span>Cobra en VES, USD, COP y BRL (Venezuela + Diáspora)</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-[#7fa2ff]" />
                  <span>Base de datos propia lista para campañas masivas por correo</span>
                </div>
              </div>
            </div>
          </div>

          {/* 4 pilares rápidos de seguridad y control */}
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { icon: ShieldCheck, title: 'Anti-fraude', sub: 'Bloquea refs repetidas' },
              { icon: CreditCard, title: '4 Monedas', sub: 'Tasa del día editable' },
              { icon: Mail, title: 'Envío de Correos', sub: 'OTP, cierre y campañas' },
              { icon: Globe2, title: 'Multi-IA', sub: 'Gemini, GPT, DeepSeek, Grok' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
                >
                  <Icon className="h-5 w-5 text-[#7fa2ff]" />
                  <div className="mt-3 text-sm font-extrabold text-white">{item.title}</div>
                  <div className="mt-0.5 text-xs text-white/60">{item.sub}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. HOJA DE RUTA EN 3 PASOS VISUALES */}
      <section id="roadmap" className="mx-auto max-w-7xl px-6 py-20 sm:px-10 sm:py-24">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#1454f5]">
            04 · Estado del Proyecto
          </p>
          <h2 className="mt-3 text-3xl font-extrabold leading-[1.02] tracking-[-0.045em] text-[#0b0d12] sm:text-5xl">
            3 pasos claros.
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {[
            {
              num: '01',
              badge: '90% Listo Hoy',
              title: 'Taquilla + CRM + IA',
              items: ['Taquilla Online 30 días', 'IA 24/7 + horarios reales', 'Pagos + Anti-fraude', 'Cierre Diario + Ganadores'],
            },
            {
              num: '02',
              badge: 'Siguiente Paso',
              title: 'VPS + Betf4 + Correos',
              items: ['Servidor Contabo + SSL', 'Conexión API Betf4', 'Telegram + Chatwoot', 'Correos masivos y OTP'],
            },
            {
              num: '03',
              badge: 'Escala',
              title: 'Agencias B2B y Campañas',
              items: ['Captación de agencias', 'Reactivación automática', 'Campañas multicanal', 'Crecimiento continuo'],
            },
          ].map((r) => (
            <div
              key={r.num}
              className="group rounded-[28px] border border-[#e3e6ee] bg-white p-8 transition-colors duration-500 hover:border-[#1454f5] hover:bg-[#1454f5]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#1454f5] transition-colors duration-500 group-hover:text-white/80">
                  {r.num}
                </span>
                <span className="rounded-full bg-[#f4f5f8] px-3 py-1 text-[11px] font-bold text-[#0b0d12] transition-colors duration-500 group-hover:bg-white/15 group-hover:text-white">
                  {r.badge}
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-extrabold tracking-[-0.03em] text-[#0b0d12] transition-colors duration-500 group-hover:text-white">
                {r.title}
              </h3>
              <ul className="mt-5 space-y-2.5 text-sm font-semibold text-[#5b6070] transition-colors duration-500 group-hover:text-white/90">
                {r.items.map((it) => (
                  <li key={it} className="flex items-center gap-2.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1454f5] transition-colors duration-500 group-hover:bg-white" />
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* CIERRE DIRECTO A LA DEMO */}
      <section className="bg-[#0b0d12] py-20 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-6 sm:px-10 lg:flex-row lg:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#7fa2ff]">
              Demo en vivo
            </p>
            <h2 className="mt-2 text-3xl font-extrabold leading-[1.02] tracking-[-0.05em] text-white sm:text-5xl">
              Veámoslo funcionando.
            </h2>
          </div>

          <div className="flex flex-wrap gap-3.5">
            <Link
              href="/login"
              className="group inline-flex min-h-[54px] items-center gap-4 rounded-full bg-white py-2 pl-7 pr-2.5 text-sm font-semibold text-[#0b0d12] transition hover:bg-[#e8eefe]"
            >
              <span>Abrir CRM</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1454f5] text-white transition group-hover:scale-105">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
            <Link
              href="/play-chat"
              className="inline-flex min-h-[54px] items-center gap-2 rounded-full border border-white/20 px-7 text-sm font-semibold text-white transition hover:border-white"
            >
              Abrir Taquilla Online
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
