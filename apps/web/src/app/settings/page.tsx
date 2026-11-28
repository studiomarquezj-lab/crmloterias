'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { DollarSign, Plus, RefreshCw, Save, Settings, ShieldAlert, UserPlus, Users } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { apiFetch } from '../../lib/api';

interface ReceivingAccount {
  id: string;
  title: string;
  currency: 'VES' | 'USD' | 'COP' | 'BRL';
  copyText: string;
  details: string;
}

interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  status: string;
  createdAt: string;
  roles: Array<{ code: string; name: string }>;
}

interface RoleItem {
  id: string;
  code: string;
  name: string;
}

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorName: string;
  actorEmail: string;
  createdAt: string;
}

export default function SettingsPage() {
  const [tab, setTab] = useState<'FINANCE' | 'USERS' | 'AUDIT'>('FINANCE');
  const [rates, setRates] = useState({ USD: '926.36', COP: '0.2591', BRL: '165.89' });
  const [bcvInfo, setBcvInfo] = useState<string>('BCV Oficial en vivo');
  const [syncingBcv, setSyncingBcv] = useState(false);
  const [accounts, setAccounts] = useState<ReceivingAccount[]>([]);
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditRow[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form nuevo usuario
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newRole, setNewRole] = useState('agent_sales');

  const loadFinance = useCallback(async () => {
    const fin = await apiFetch<{
      ratesToVes: { USD: number; COP: number; BRL: number };
      bcvSource?: string;
      bcvUpdatedAt?: string;
      receivingAccounts: ReceivingAccount[];
    }>('/settings/finance');
    setRates({
      USD: String(fin.ratesToVes.USD),
      COP: String(fin.ratesToVes.COP),
      BRL: String(fin.ratesToVes.BRL),
    });
    if (fin.bcvSource) {
      const dt = fin.bcvUpdatedAt
        ? new Date(fin.bcvUpdatedAt).toLocaleDateString('es-VE')
        : 'Hoy';
      setBcvInfo(`${fin.bcvSource} · ${dt}`);
    }
    setAccounts(fin.receivingAccounts);
  }, []);

  async function handleSyncBcv() {
    setSyncingBcv(true);
    setFeedback(null);
    setError(null);
    try {
      const fin = await apiFetch<{
        ratesToVes: { USD: number; COP: number; BRL: number };
        bcvSource?: string;
        bcvUpdatedAt?: string;
      }>('/settings/finance/sync-bcv', { method: 'POST' });
      setRates({
        USD: String(fin.ratesToVes.USD),
        COP: String(fin.ratesToVes.COP),
        BRL: String(fin.ratesToVes.BRL),
      });
      setBcvInfo(
        `${fin.bcvSource ?? 'BCV Oficial'} · ${fin.bcvUpdatedAt ? new Date(fin.bcvUpdatedAt).toLocaleDateString('es-VE') : 'Hoy'}`,
      );
      setFeedback(`Tasa oficial BCV sincronizada en vivo: 1 USD = Bs. ${fin.ratesToVes.USD}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo consultar el API del BCV');
    } finally {
      setSyncingBcv(false);
    }
  }

  const loadUsers = useCallback(async () => {
    const [u, r] = await Promise.all([
      apiFetch<StaffUser[]>('/settings/users'),
      apiFetch<RoleItem[]>('/settings/roles'),
    ]);
    setUsers(u);
    setRoles(r);
    if (r.length > 0 && !newRole) setNewRole(r[0]!.code);
  }, [newRole]);

  const loadAudit = useCallback(async () => {
    const logs = await apiFetch<AuditRow[]>('/settings/audit?limit=80');
    setAuditLogs(logs);
  }, []);

  useEffect(() => {
    setError(null);
    if (tab === 'FINANCE') void loadFinance().catch((e: Error) => setError(e.message));
    if (tab === 'USERS') void loadUsers().catch((e: Error) => setError(e.message));
    if (tab === 'AUDIT') void loadAudit().catch((e: Error) => setError(e.message));
  }, [tab, loadFinance, loadUsers, loadAudit]);

  async function handleSaveFinance(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setError(null);
    try {
      await apiFetch('/settings/finance', {
        method: 'PUT',
        body: JSON.stringify({
          ratesToVes: {
            USD: Number(rates.USD),
            COP: Number(rates.COP),
            BRL: Number(rates.BRL),
          },
          receivingAccounts: accounts,
        }),
      });
      setFeedback('Tasas del día y cuentas receptoras guardadas (actualizadas en vivo en la Taquilla).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error guardando configuración');
    }
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setError(null);
    try {
      await apiFetch('/settings/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: newName.trim(),
          email: newEmail.trim(),
          password: newPass,
          roleCode: newRole,
        }),
      });
      setNewName('');
      setNewEmail('');
      setNewPass('');
      setFeedback('Usuario del equipo creado con éxito.');
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando usuario');
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 p-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Settings className="h-5 w-5 text-emerald-600" />
              Configuración Financiera, Equipo y Auditoría
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Edita las tasas del día, cuentas receptoras oficiales, usuarios del equipo y revisa la bitácora inmutable.
            </p>
          </div>
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: 'FINANCE', label: 'Tasas y Cuentas', icon: DollarSign },
                { id: 'USERS', label: 'Usuarios y Roles', icon: Users },
                { id: 'AUDIT', label: 'Auditoría Dueño', icon: ShieldAlert },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    tab === t.id ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </header>

        {feedback && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            {feedback}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        {tab === 'FINANCE' && (
          <form onSubmit={(e) => void handleSaveFinance(e)} className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Tasas de Cambio del Día (hacia VES)
                  </h2>
                  <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                    Fuente activa: {bcvInfo}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={syncingBcv}
                  onClick={() => void handleSyncBcv()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingBcv ? 'animate-spin' : ''}`} />
                  {syncingBcv ? 'Consultando BCV...' : 'Sincronizar BCV Oficial'}
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">1 USD en Bs. (VES)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={rates.USD}
                    onChange={(e) => setRates({ ...rates, USD: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">1 COP en Bs. (VES)</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={rates.COP}
                    onChange={(e) => setRates({ ...rates, COP: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">1 BRL en Bs. (VES)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={rates.BRL}
                    onChange={(e) => setRates({ ...rates, BRL: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-slate-900"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Cuentas Receptoras Oficiales (visibles en el botón &quot;Dónde Pagar&quot; del Chat)
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setAccounts([
                      ...accounts,
                      {
                        id: `acc_${Date.now().toString(36)}`,
                        title: 'Nueva Cuenta',
                        currency: 'VES',
                        copyText: '',
                        details: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar cuenta
                </button>
              </div>
              <div className="mt-4 space-y-3">
                {accounts.map((acc, idx) => (
                  <div
                    key={acc.id}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-4"
                  >
                    <input
                      type="text"
                      value={acc.title}
                      onChange={(e) => {
                        const next = [...accounts];
                        next[idx] = { ...acc, title: e.target.value };
                        setAccounts(next);
                      }}
                      placeholder="Título (ej. Pago Móvil)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <select
                      value={acc.currency}
                      onChange={(e) => {
                        const next = [...accounts];
                        next[idx] = { ...acc, currency: e.target.value as ReceivingAccount['currency'] };
                        setAccounts(next);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="VES">VES</option>
                      <option value="USD">USD</option>
                      <option value="COP">COP</option>
                      <option value="BRL">BRL</option>
                    </select>
                    <input
                      type="text"
                      value={acc.details}
                      onChange={(e) => {
                        const next = [...accounts];
                        next[idx] = { ...acc, details: e.target.value };
                        setAccounts(next);
                      }}
                      placeholder="Resumen visible"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={acc.copyText}
                      onChange={(e) => {
                        const next = [...accounts];
                        next[idx] = { ...acc, copyText: e.target.value };
                        setAccounts(next);
                      }}
                      placeholder="Texto exacto que copia el cliente"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                ))}
              </div>
              <button
                type="submit"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Save className="h-4 w-4" />
                Guardar Tasas y Cuentas Oficiales
              </button>
            </section>
          </form>
        )}

        {tab === 'USERS' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <form
              onSubmit={(e) => void handleCreateUser(e)}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <UserPlus className="h-4 w-4 text-emerald-600" />
                Nuevo Integrante del Equipo
              </h2>
              <input
                type="text"
                required
                placeholder="Nombre completo"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="email"
                required
                placeholder="correo@empresa.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Contraseña (min 8 caracteres)"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.code}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Crear Usuario
              </button>
            </form>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
              <h2 className="text-sm font-bold text-slate-900">Usuarios Activos ({users.length})</h2>
              <div className="mt-3 divide-y divide-slate-100">
                {users.map((u) => (
                  <div key={u.id} className="flex items-center justify-between py-3 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{u.fullName}</div>
                      <div className="text-slate-500">{u.email}</div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {u.roles.map((r) => (
                        <span
                          key={r.code}
                          className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800"
                        >
                          {r.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'AUDIT' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              Bitácora Inmutable de Auditoría (Últimos {auditLogs.length} eventos)
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Fecha</th>
                    <th className="py-2 pr-3">Responsable</th>
                    <th className="py-2 pr-3">Acción</th>
                    <th className="py-2">Entidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 pr-3 text-slate-500">
                        {new Date(l.createdAt).toLocaleString('es-VE')}
                      </td>
                      <td className="py-2 pr-3 font-semibold text-slate-800">{l.actorName}</td>
                      <td className="py-2 pr-3 font-mono text-[11px] text-emerald-700">{l.action}</td>
                      <td className="py-2 text-slate-600">
                        {l.entityType} {l.entityId ? `(${l.entityId.slice(0, 12)})` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
