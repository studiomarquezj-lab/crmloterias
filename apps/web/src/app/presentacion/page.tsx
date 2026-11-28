import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  CreditCard,
  Lock,
  MessageSquareText,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Ticket,
  Trophy,
} from 'lucide-react';

const PILLARS = [
  {
    icon: Smartphone,
    title: 'Taquilla Online + Omnicanal',
    desc: 'Chat propio del jugador en PC y móvil (con sesión de 30 días, tickets impresos y resultados en vivo) unificado con Telegram y WhatsApp en una sola bandeja.',
    tag: 'Canal propio sin bloqueos',
  },
  {
    icon: Bot,
    title: 'Agente IA 24/7 con Reglas Reales',
    desc: 'Entiende jugadas en lenguaje natural, respeta horarios de cierre de Caracas (Triple Pirámide, Zoológico Activo y Ruletica), bloquea sorteos cerrados y escala a humano.',
    tag: 'Multi-LLM (Gemini, GPT, DeepSeek, Grok)',
  },
  {
    icon: CreditCard,
    title: 'Control Anti-Fraude Multimoneda',
    desc: 'Pagos en VES (Pago Móvil), USD (Zelle/Binance), COP (Nequi) y BRL (PIX) con comprobante obligatorio, bloqueo de referencias duplicadas y aprobación administrativa.',
    tag: 'Cero comprobantes repetidos',
  },
  {
    icon: BarChart3,
    title: 'Cierre Diario y Cruce de Ganadores',
    desc: 'Resúmenes automáticos separados para Dueño, Administradora y Contabilidad (con CSV descargable), conversión con tasa del día y cruce automático de tickets ganadores.',
    tag: 'Control financiero total',
  },
];

const FLOW_STEPS = [
  {
    step: '01',
    title: 'El jugador escribe o entra a la Taquilla',
    detail: 'Se registra una sola vez con cédula y verificación, o entra directo con su sesión guardada.',
  },
  {
    step: '02',
    title: 'La IA valida horario y monta la solicitud',
    detail: 'Comprueba en tiempo real que el sorteo siga abierto hoy y registra el ticket en estado SOLICITUD.',
  },
  {
    step: '03',
    title: 'Reporte de pago y verificación bancaria',
    detail: 'El jugador envía monto, referencia y captura. Administración verifica en el banco y aprueba en 1 clic.',
  },
  {
    step: '04',
    title: 'Ticket oficial, Kanban y Cierre Diario',
    detail: 'El ticket pasa a PAGADO, el Pipeline avanza solo y al cierre del día llegan los reportes a Dirección y Contabilidad.',
  },
];

const ROADMAP = [
  {
    phase: 'Fase 1 · Operación B2C',
    status: 'Listo (~90% · Demo en vivo)',
    statusCls: 'bg-emerald-100 text-emerald-800',
    items: [
      'Taquilla Oficial Online responsive + cookies 30 días',
      'Agente IA 24/7 + RAG + filtro anti-inyección y sorteos cerrados',
      'Verificación de pagos multimoneda + anti-duplicados',
      'Cierre diario (Dueño / Admin / Contabilidad), CSV y auditoría',
    ],
  },
  {
    phase: 'Fase 2 · Producción y Conexiones',
    status: 'Siguiente paso (Despliegue)',
    statusCls: 'bg-amber-100 text-amber-800',
    items: [
      'Despliegue en VPS propio (Contabo) con dominio y HTTPS',
      'Conexión directa al API oficial de Betf4 (emisión y saldos)',
      'Chatwoot + Telegram Bot + WhatsApp Cloud API + SMTP real',
      'Almacenamiento de comprobantes y notas de voz en MinIO/S3',
    ],
  },
  {
    phase: 'Fase 3 · Expansión B2B',
    status: 'Arquitectura preparada',
    statusCls: 'bg-slate-100 text-slate-700',
    items: [
      'Portal de captación y onboarding KYC para nuevas agencias',
      'Pipelines dedicados de revendedores y comisiones',
      'Campañas segmentadas y reactivación automática',
    ],
  },
];

export default function PresentacionPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Barra superior limpia */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Ticket className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold leading-tight text-slate-900">CRM Loterías</div>
              <div className="text-[11px] font-medium text-slate-500">
                Presentación Ejecutiva · Uso Interno
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/play-chat"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Demo Jugador
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <Lock className="h-3.5 w-3.5" />
              Entrar al CRM
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-16 px-6 py-12">
        {/* Hero Ejecutivo */}
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <Sparkles className="h-3.5 w-3.5" />
            Plataforma Propia · Operación Omnicanal B2C + IA 24/7
          </div>

          <h1 className="mt-5 max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Un solo sistema interno para vender loterías, verificar pagos multimoneda y cerrar caja cada noche.
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Diseñado específicamente para nuestra operación de{' '}
            <strong className="text-slate-900">
              Triple Pirámide de Oro, Zoológico Activo y Ruletica Millonaria
            </strong>
            , preparado para conectarse directo con Betf4 sin depender de plataformas externas costosas ni arriesgar bloqueos de cuentas.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700"
            >
              Abrir Panel Administrativo (CRM)
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/play-chat"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 transition hover:border-emerald-400 hover:bg-emerald-50"
            >
              <MessageSquareText className="h-4 w-4 text-emerald-600" />
              Probar Taquilla Online (Vista Jugador)
            </Link>
          </div>

          {/* Métricas clave de valor */}
          <div className="mt-10 grid grid-cols-2 gap-4 border-t border-slate-100 pt-8 sm:grid-cols-4">
            {[
              { value: '4 Monedas', label: 'VES · USD · COP · BRL' },
              { value: '24/7', label: 'Agente IA con horarios reales' },
              { value: '~$7/mes', label: 'Infraestructura propia en VPS' },
              { value: '100%', label: 'Código y base de datos propios' },
            ].map((stat) => (
              <div key={stat.label}>
                <div className="text-xl font-extrabold text-slate-900 sm:text-2xl">{stat.value}</div>
                <div className="mt-0.5 text-xs font-medium text-slate-500">{stat.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Los 4 Pilares */}
        <section>
          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900">¿Qué resuelve esta plataforma?</h2>
            <p className="mt-1 text-sm text-slate-500">
              Elimina el caos de chats dispersos, comprobantes sin verificar y cuadres manuales en Excel.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-emerald-200"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                      {item.tag}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Flujo operativo en 4 pasos */}
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Cómo funciona el flujo de una jugada</h2>
              <p className="mt-1 text-sm text-slate-500">
                Desde que el cliente escribe hasta que se verifica el dinero y queda registrado en el cierre contable.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Trazabilidad y auditoría completa
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FLOW_STEPS.map((st) => (
              <div key={st.step} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="text-xs font-extrabold text-emerald-700">PASO {st.step}</div>
                <div className="mt-1.5 text-sm font-bold text-slate-900">{st.title}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{st.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Comparativa rápida de costos */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Alternativa SaaS tradicional
            </div>
            <h3 className="mt-1 text-lg font-bold text-slate-900">GoHighLevel + Integraciones</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>• $97 a $297 USD/mes en licencias fijas</li>
              <li>• No entiende horarios de loterías ni animalitos de Venezuela</li>
              <li>• Sin control de tickets SOLICITUD / PAGADO / COBRADO</li>
              <li>• Sin bloqueo anti-fraude de referencias bancarias ni conexión nativa a Betf4</li>
            </ul>
          </div>

          <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50/40 p-6 shadow-sm">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Nuestra Plataforma Propia
            </div>
            <h3 className="mt-1 text-lg font-bold text-slate-900">CRM Loterías + Chatwoot + IA</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-800">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>~$7 USD/mes en VPS propio (agentes, chats y canales ilimitados)</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>Hecho a medida para Triple Pirámide, Zoológico Activo y Ruletica</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>Reportes automáticos para Dueño, Administración y Contabilidad</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>Arquitectura lista para conectar al API oficial de Betf4</span>
              </li>
            </ul>
          </div>
        </section>

        {/* Roadmap en 3 fases */}
        <section>
          <div className="mb-6 flex items-center gap-2">
            <Trophy className="h-5 w-5 text-emerald-600" />
            <h2 className="text-xl font-bold text-slate-900">Estado actual y hoja de ruta</h2>
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {ROADMAP.map((r) => (
              <div key={r.phase} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${r.statusCls}`}>
                  {r.status}
                </span>
                <h3 className="mt-3 text-base font-bold text-slate-900">{r.phase}</h3>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
                  {r.items.map((it) => (
                    <li key={it} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        CRM Loterías · Documento interactivo interno de presentación · Acceso operativo en{' '}
        <Link href="/login" className="font-semibold text-emerald-700 hover:underline">
          /login
        </Link>
      </footer>
    </div>
  );
}
