'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { CheckCircle2, Lock, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import type { AuthUser } from '@crm/contracts';
import { Betf4Ribbon } from '../../components/Betf4Ribbon';
import { apiFetch, setAuthSession } from '../../lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@loterias.local');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ accessToken: string; user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          ...(needsMfa && mfaCode ? { mfaCode } : {}),
        }),
      });
      setAuthSession(res.accessToken, res.user);
      router.push('/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de autenticación';
      if (msg.includes('MFA_REQUIRED')) {
        setNeedsMfa(true);
        setError('Ingresa el código de 6 dígitos de tu app autenticadora (2FA).');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-betf4-surface lg:flex-row">
      {/* Panel Izquierdo: Identidad Corporativa Betf4 */}
      <section className="betf4-hero-grid relative flex flex-col justify-between overflow-hidden px-8 py-10 text-white lg:w-[48%] lg:px-14 lg:py-14">
        <div className="absolute inset-x-0 top-0">
          <Betf4Ribbon heightClass="h-2" />
        </div>

        <div className="relative z-10">
          <div className="inline-flex items-center rounded-full bg-white px-5 py-2.5 shadow-betf4-lg">
            <img
              src="/betf4-logo.svg"
              alt="BETF4 — Tu sistema de apuestas confiable"
              className="h-9 w-auto object-contain"
            />
          </div>

          <div className="mt-10 space-y-2">
            <div className="inline-block bg-betf4-blue px-4 py-1.5 text-2xl font-black uppercase tracking-tight text-white shadow-[6px_6px_0_rgba(0,0,0,0.28)] sm:text-3xl">
              CRM OMNICANAL
            </div>
            <br />
            <div className="inline-block bg-betf4-yellow px-4 py-1.5 text-2xl font-black uppercase tracking-tight text-betf4-navy shadow-[8px_8px_0_#007A14] sm:text-3xl">
              TAQUILLA Y GESTIÓN 24/7
            </div>
          </div>

          <p className="mt-6 max-w-md text-sm font-medium leading-relaxed text-slate-200">
            Centraliza WhatsApp, Telegram y Taquilla Online con Agente IA, verificación bancaria multimoneda (VES, USD, COP, BRL) y cierre diario automático.
          </p>

          <ul className="mt-8 space-y-3 text-xs font-semibold text-slate-100">
            {[
              'Triple Pirámide de Oro · Zoológico Activo · Ruletica Millonaria',
              'Verificación de comprobantes con bloqueo anti-duplicados',
              'Cierre automático para Dueño, Administración y Contabilidad',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-betf4-green text-white">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 mt-10 flex items-center justify-between border-t border-white/15 pt-5 text-[11px] text-slate-300">
          <span>Seguridad RBAC · Auditoría Inmutable · AES-256</span>
          <Link
            href="/play-chat"
            className="inline-flex items-center gap-1.5 rounded-full bg-betf4-green px-3.5 py-1.5 font-bold text-white transition hover:bg-betf4-greenBright"
          >
            <Smartphone className="h-3.5 w-3.5" />
            Ir a Taquilla Online
          </Link>
        </div>
      </section>

      {/* Panel Derecho: Formulario de Acceso */}
      <section className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="w-full max-w-md overflow-hidden rounded-3xl border border-betf4-border bg-white shadow-betf4-lg"
        >
          <Betf4Ribbon heightClass="h-2" />
          <div className="p-8">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-betf4-surfaceAlt px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-betf4-blue">
                <ShieldCheck className="h-3.5 w-3.5" />
                Acceso Corporativo · 2FA
              </div>
              <h1 className="mt-3 text-2xl font-black tracking-tight text-betf4-navy">
                Iniciar sesión
              </h1>
              <p className="mt-1 text-xs font-medium text-slate-500">
                Ingresa con tu cuenta de administrador, taquillero o contabilidad.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-betf4-navy">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-betf4-border bg-betf4-surface py-2.5 pl-10 pr-3 text-sm font-medium text-betf4-navy placeholder-slate-400 outline-none transition focus:border-betf4-blue focus:bg-white focus:ring-2 focus:ring-betf4-blue/15"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-betf4-navy">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full rounded-xl border border-betf4-border bg-betf4-surface py-2.5 pl-10 pr-3 text-sm font-medium text-betf4-navy placeholder-slate-400 outline-none transition focus:border-betf4-blue focus:bg-white focus:ring-2 focus:ring-betf4-blue/15"
                  />
                </div>
              </div>

              {needsMfa && (
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-betf4-blue">
                    Código 2FA (6 dígitos)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="123456"
                    className="w-full rounded-xl border-2 border-betf4-yellow bg-amber-50/40 px-3.5 py-2.5 text-center font-mono text-lg font-bold tracking-widest text-betf4-navy outline-none"
                  />
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-betf4-blue py-3 text-sm font-extrabold uppercase tracking-wide text-white shadow-md shadow-betf4-blue/25 transition hover:bg-betf4-blueDark disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Validando acceso...' : 'Entrar al CRM Betf4'}
              </button>
            </div>
          </div>
        </form>
      </section>
    </main>
  );
}
