'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MessageSquarePlus, Search, UserPlus } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { apiFetch } from '../../lib/api';

interface ContactRow {
  id: string;
  fullName: string;
  phoneE164: string;
  email: string | null;
  betf4PlayerId: string | null;
  sourceChannel: string;
}

export default function ContactsPage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [search, setSearch] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneE164, setPhoneE164] = useState('+58');
  const [betf4PlayerId, setBetf4PlayerId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadContacts = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    const data = await apiFetch<ContactRow[]>(`/contacts?${params.toString()}`);
    setContacts(data);
  }, [search]);

  useEffect(() => {
    void loadContacts();
  }, [loadContacts]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/contacts', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phoneE164: phoneE164.trim(),
          betf4PlayerId: betf4PlayerId.trim() || undefined,
          sourceChannel: 'WEB',
        }),
      });
      setFullName('');
      setPhoneE164('+58');
      setBetf4PlayerId('');
      await loadContacts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando cliente');
    }
  }

  async function handleOpenChat(contactId: string) {
    await apiFetch('/conversations', {
      method: 'POST',
      body: JSON.stringify({ contactId, initialMessage: 'Inicio de atención al jugador' }),
    });
    router.push('/inbox');
  }

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 lg:p-8">
        <header className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-betf4-navy">Jugadores B2C</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Directorio protegido con control RBAC, teléfonos +58 y vinculación directa a Betf4.
          </p>
        </header>

        <form
          onSubmit={(e) => void handleCreate(e)}
          className="mb-6 grid grid-cols-1 gap-3 rounded-2xl border border-betf4-border bg-white p-4 shadow-sm md:grid-cols-4"
        >
          <input
            type="text"
            required
            placeholder="Nombre del jugador"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-betf4-navy placeholder-slate-400 outline-none focus:border-betf4-blue focus:bg-white"
          />
          <input
            type="text"
            required
            placeholder="+584121234567"
            value={phoneE164}
            onChange={(e) => setPhoneE164(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-betf4-navy placeholder-slate-400 outline-none focus:border-betf4-blue focus:bg-white"
          />
          <input
            type="text"
            placeholder="ID Betf4 (opcional)"
            value={betf4PlayerId}
            onChange={(e) => setBetf4PlayerId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-betf4-navy placeholder-slate-400 outline-none focus:border-betf4-blue focus:bg-white"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-betf4-blue px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-betf4-blueDark"
          >
            <UserPlus className="h-4 w-4" />
            Registrar jugador
          </button>
        </form>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nombre, teléfono +58, cédula o ID Betf4..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-betf4-border bg-white py-2.5 pl-10 pr-4 text-sm text-betf4-navy placeholder-slate-400 shadow-sm outline-none focus:border-betf4-blue"
          />
        </div>

        <div className="overflow-hidden rounded-2xl border border-betf4-border bg-white shadow-sm">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-betf4-border bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Jugador</th>
                <th className="px-4 py-3">Teléfono</th>
                <th className="px-4 py-3">ID Betf4</th>
                <th className="px-4 py-3">Canal</th>
                <th className="px-4 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contacts.map((c) => (
                <tr key={c.id} className="transition hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-betf4-surfaceAlt text-xs font-bold text-betf4-navy">
                        {c.fullName.slice(0, 2).toUpperCase()}
                      </div>
                      <span className="font-semibold text-betf4-navy">{c.fullName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{c.phoneE164}</td>
                  <td className="px-4 py-3">
                    {c.betf4PlayerId ? (
                      <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                        {c.betf4PlayerId}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Sin vincular</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-betf4-surfaceAlt px-2 py-0.5 text-xs font-semibold text-betf4-blue">
                      {c.sourceChannel}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleOpenChat(c.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-betf4-blue px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-betf4-blueDark"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      Abrir chat
                    </button>
                  </td>
                </tr>
              ))}
              {contacts.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-400">
                    Aún no hay jugadores registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
