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
  Ticket,
  Users,
} from 'lucide-react';
import type { AuthUser } from '@crm/contracts';
import { apiFetch, clearAuthSession, restoreCrmSession } from '../lib/api';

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
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside
        className={`flex shrink-0 flex-col justify-between border-r border-slate-200 bg-white transition-all duration-200 ${
          collapsed ? 'w-[70px]' : 'w-60'
        }`}
      >
        <div className="p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Ticket className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-slate-900">CRM Loterías</div>
                  <div className="truncate text-[10px] font-semibold text-emerald-700">
                    Betf4 · Multimoneda
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              title={collapsed ? 'Expandir menú' : 'Ocultar menú'}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav className="mt-5 flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  } ${collapsed ? 'justify-center' : ''}`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <Link
              href="/play-chat"
              target="_blank"
              title="Abrir Taquilla Web Oficial"
              className={`flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 ${
                collapsed ? 'justify-center' : ''
              }`}
            >
              <Smartphone className="h-4 w-4 shrink-0 text-emerald-600" />
              {!collapsed && <span className="truncate">Taquilla Oficial</span>}
            </Link>
          </div>
        </div>

        <div className="border-t border-slate-200 p-3">
          {user && !collapsed && (
            <div className="mb-2.5 flex items-center gap-2 rounded-lg bg-slate-50 p-2 ring-1 ring-slate-200/80">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-800">
                {user.fullName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-slate-900">{user.fullName}</div>
                <div className="flex items-center gap-1 truncate text-[10px] text-slate-500">
                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                  {user.roles[0] ?? 'AGENTE'}
                </div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="Cerrar sesión"
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && 'Salir'}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
