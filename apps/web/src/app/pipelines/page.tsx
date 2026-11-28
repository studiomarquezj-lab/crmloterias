'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { GripVertical, Plus, X } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { apiFetch, formatVes } from '../../lib/api';

interface PipelineSummary {
  id: string;
  name: string;
  category: string;
}

interface BoardStage {
  id: string;
  name: string;
  color: string;
  totalValueVes: number;
  opportunities: Array<{
    id: string;
    title: string;
    estimatedValue: number;
    currency: string;
    status: string;
    contact: {
      id: string;
      fullName: string;
      phoneE164: string;
      betf4PlayerId: string | null;
    };
  }>;
}

interface BoardData {
  id: string;
  name: string;
  stages: BoardStage[];
}

interface ContactOption {
  id: string;
  fullName: string;
  phoneE164: string;
}

export default function PipelinesPage() {
  const [pipelines, setPipelines] = useState<PipelineSummary[]>([]);
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>('');
  const [board, setBoard] = useState<BoardData | null>(null);
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [draggedOppId, setDraggedOppId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);

  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContactId, setNewContactId] = useState('');
  const [newValueVes, setNewValueVes] = useState('500');

  const loadBoard = useCallback(async (pipelineId: string) => {
    const data = await apiFetch<BoardData>(`/pipelines/${pipelineId}/board`);
    setBoard(data);
  }, []);

  useEffect(() => {
    async function init() {
      const [pipes, contactList] = await Promise.all([
        apiFetch<PipelineSummary[]>('/pipelines'),
        apiFetch<ContactOption[]>('/contacts?limit=100'),
      ]);
      setPipelines(pipes);
      setContacts(contactList);
      if (pipes.length > 0) setSelectedPipelineId(pipes[0]!.id);
      if (contactList.length > 0) setNewContactId(contactList[0]!.id);
    }
    void init();
  }, []);

  useEffect(() => {
    if (selectedPipelineId) void loadBoard(selectedPipelineId);
  }, [selectedPipelineId, loadBoard]);

  async function handleDrop(stageId: string) {
    setDragOverStageId(null);
    if (!draggedOppId || !selectedPipelineId) return;
    await apiFetch(`/pipelines/opportunities/${draggedOppId}/move`, {
      method: 'PATCH',
      body: JSON.stringify({ stageId }),
    });
    setDraggedOppId(null);
    await loadBoard(selectedPipelineId);
  }

  async function handleCreateOpportunity(e: FormEvent) {
    e.preventDefault();
    if (!selectedPipelineId || !newContactId || !newTitle.trim()) return;
    await apiFetch('/pipelines/opportunities', {
      method: 'POST',
      body: JSON.stringify({
        pipelineId: selectedPipelineId,
        contactId: newContactId,
        title: newTitle.trim(),
        estimatedValue: Number(newValueVes || 0),
        currency: 'VES',
      }),
    });
    setNewTitle('');
    setShowNew(false);
    await loadBoard(selectedPipelineId);
  }

  return (
    <AppShell>
      <div className="flex h-screen flex-col p-6">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Pipelines Kanban B2C</h1>
            <select
              value={selectedPipelineId}
              onChange={(e) => setSelectedPipelineId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-sm outline-none focus:border-emerald-500"
            >
              {pipelines.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            {showNew ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showNew ? 'Cerrar' : 'Nueva oportunidad'}
          </button>
        </header>

        {showNew && (
          <form
            onSubmit={(e) => void handleCreateOpportunity(e)}
            className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <input
              type="text"
              required
              placeholder="Ej: Recarga Triple Zulia / Cobro de premio"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
            />
            <select
              required
              value={newContactId}
              onChange={(e) => setNewContactId(e.target.value)}
              className="min-w-[200px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none"
            >
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.phoneE164})
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              value={newValueVes}
              onChange={(e) => setNewValueVes(e.target.value)}
              placeholder="Monto VES"
              className="w-36 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Crear tarjeta
            </button>
          </form>
        )}

        <div className="flex flex-1 gap-4 overflow-x-auto pb-2">
          {board?.stages.map((stage) => {
            const isOver = dragOverStageId === stage.id;
            return (
              <div
                key={stage.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStageId(stage.id);
                }}
                onDragLeave={() => setDragOverStageId(null)}
                onDrop={() => void handleDrop(stage.id)}
                className={`flex w-72 shrink-0 flex-col rounded-2xl border transition ${
                  isOver
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-200 bg-slate-100/70'
                }`}
              >
                <div
                  className="rounded-t-2xl border-b border-slate-200 bg-white p-3.5"
                  style={{ borderTop: `3px solid ${stage.color}` }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">{stage.name}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                      {stage.opportunities.length}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-bold text-emerald-700">
                    {formatVes(stage.totalValueVes)}
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3">
                  {stage.opportunities.map((opp) => (
                    <article
                      key={opp.id}
                      draggable
                      onDragStart={() => setDraggedOppId(opp.id)}
                      className="group cursor-grab rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-emerald-400 active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{opp.title}</h3>
                        <GripVertical className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-slate-500" />
                      </div>
                      <div className="mt-1.5 text-xs font-medium text-slate-600">
                        {opp.contact.fullName}
                      </div>
                      <div className="text-[11px] text-slate-400">{opp.contact.phoneE164}</div>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                        <span className="text-xs font-bold text-emerald-700">
                          {formatVes(opp.estimatedValue)}
                        </span>
                        {opp.contact.betf4PlayerId && (
                          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                            {opp.contact.betf4PlayerId}
                          </span>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
