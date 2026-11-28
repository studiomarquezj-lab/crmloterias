'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import {
  BarChart3,
  Bot,
  CreditCard,
  Kanban,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import type { AuthUser } from '@crm/contracts';
import { apiFetch, clearAuthSession, restoreCrmSession } from '../lib/api';
import { Betf4Ribbon } from './Betf4Ribbon';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/inbox', label: 'Bandeja Unificada', icon: MessageSquareText },
  { href: '/payments', label: 'Verificación de Pagos', icon: CreditCard },
  { href: '/reports', label: 'Cierre Diario y Premios', icon: BarChart3 },
  { href: '/ai-agent', label: 'Agente IA & RAG', icon: Bot },
  { href: '/pipelines', label: 'Pipelines Kanban', icon: Kanban },
  { href: '/contacts', label: 'Jugadores B2C', icon: Users },
  { href: '/settings', label: 'Tasas, Cuentas y Audit', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    let active = true;
    void restoreCrmSession().then((restored) => {
      if (!active) return;
      if (!restored) {
        router.replace('/login');
        return;
      }
      setUser(restored);
    });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignorar error de red
    }
    clearAuthSession();
    router.replace('/login');
  }

  return (
    <div className="flex min-h-screen bg-betf4-surface text-betf4-navy">
      <aside
        className={`flex shrink-0 flex-col justify-between border-r border-betf4-border bg-white shadow-betf4 transition-all duration-200 ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        <div>
          <Betf4Ribbon heightClass="h-1.5" />
          <div className="p-3">
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-betf4-border bg-betf4-surface p-2.5">
              {!collapsed ? (
                <Link href="/dashboard" className="flex min-w-0 items-center gap-2">
                  <img
                    src="/betf4-logo.svg"
                    alt="BETF4"
                    className="h-8 w-auto max-w-[138px] object-contain"
                  />
                </Link>
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-betf4-blue text-xs font-black text-betf4-yellow">
                  B4
                </div>
              )}
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                title={collapsed ? 'Expandir menú' : 'Ocultar menú'}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-betf4-surfaceAlt hover:text-betf4-blue"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            </div>

            <nav className="mt-4 flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-bold transition ${
                      active
                        ? 'border-l-4 border-betf4-yellow bg-betf4-blue text-white shadow-sm'
                        : 'text-slate-600 hover:bg-betf4-surfaceAlt hover:text-betf4-blue'
                    } ${collapsed ? 'justify-center px-0' : ''}`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-betf4-yellow' : 'text-slate-400 group-hover:text-betf4-blue'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}

              <div className="my-2.5 border-t border-betf4-border" />
              <Link
                href="/play-chat"
                target="_blank"
                title="Taquilla Online"
                className={`flex items-center gap-3 rounded-xl bg-betf4-green px-3 py-2.5 text-[13px] font-extrabold text-white shadow-sm transition hover:bg-betf4-greenBright ${
                  collapsed ? 'justify-center px-0' : ''
                }`}
              >
                <Smartphone className="h-4 w-4 shrink-0 text-betf4-yellow" />
                {!collapsed && <span className="truncate">Taquilla Online</span>}
              </Link>
            </nav>
          </div>
        </div>

        <div className="border-t border-betf4-border p-3">
          {user && !collapsed && (
            <div className="mb-2.5 rounded-xl border border-betf4-border bg-betf4-surface p-2.5">
              <div className="truncate text-xs font-extrabold text-betf4-navy">{user.fullName}</div>
              <div className="truncate text-[11px] text-slate-500">{user.email}</div>
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-betf4-surfaceAlt px-2 py-0.5 text-[10px] font-bold text-betf4-blue">
                <ShieldCheck className="h-3 w-3" />
                {user.roles.join(', ')}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="Cerrar sesión"
            className={`flex w-full items-center justify-center gap-2 rounded-xl border border-betf4-border bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 ${
              collapsed ? 'px-0' : ''
            }`}
          >
            <LogOut className="h-3.5 w-3.5" />
            {!collapsed && <span>Cerrar sesión</span>}
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
