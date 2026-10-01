'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  HelpCircle,
  Bug,
  Sparkles,
  CheckSquare,
  KeyRound,
  Monitor,
  Plus,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Pencil,
  Trash2,
  CheckCircle2,
  Settings2,
} from 'lucide-react';

const ICONS: Record<string, any> = {
  help: HelpCircle,
  bug: Bug,
  feature: Sparkles,
  task: CheckSquare,
  access: KeyRound,
  hardware: Monitor,
};

const ICON_OPTS = [
  { id: 'help', label: 'Help' },
  { id: 'bug', label: 'Bug' },
  { id: 'feature', label: 'Feature' },
  { id: 'task', label: 'Task' },
  { id: 'access', label: 'Access' },
  { id: 'hardware', label: 'Hardware' },
];

const TYPE_OPTS = ['task', 'bug', 'feature', 'chore'];
const PRIORITY_OPTS = ['urgent', 'high', 'medium', 'low'];

const SEED_TEMPLATES = [
  { name: 'General request', description: 'Anything else the team can help with.', icon: 'help', taskType: 'task', priority: 'medium' },
  { name: 'Report a bug', description: 'Something is broken. Tell us what happened.', icon: 'bug', taskType: 'bug', priority: 'high' },
  { name: 'Request a feature', description: 'Suggest an improvement or new capability.', icon: 'feature', taskType: 'feature', priority: 'medium' },
  { name: 'Request access', description: 'Need access to a tool, repo, or environment.', icon: 'access', taskType: 'task', priority: 'high' },
];

/**
 * JSM-style portal: pick a request type, fill a short form, submit.
 * Submissions become tasks (reporter = submitter) for agents to triage
 * in Queues. Types are managed by project maintainers and admins.
 */
export function PortalView({
  projectId,
  projectName,
  canManage,
  onSelectTask,
  onTasksChanged,
}: {
  projectId: string;
  projectName: string;
  canManage: boolean;
  onSelectTask?: (task: any) => void;
  onTasksChanged?: () => void;
}) {
  const [types, setTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [managing, setManaging] = useState(false);
  const [selected, setSelected] = useState<any | null>(null);

  // Submit form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('medium');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<any | null>(null);

  // Type editor
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ name: '', description: '', icon: 'help', taskType: 'task', priority: 'medium' });
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/request-types`);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || 'Could not load request types');
      }
      setTypes((await res.json()).data || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    setSelected(null);
    setCreated(null);
    setManaging(false);
    refresh();
  }, [refresh]);

  const openType = (t: any) => {
    setSelected(t);
    setTitle('');
    setDescription('');
    setPriority(t.priority || 'medium');
    setCreated(null);
    setError('');
  };

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !title.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestTypeId: selected.id,
          title: title.trim(),
          description: description.trim(),
          priority,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not submit request');
      setCreated(json.data);
      onTasksChanged?.();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const saveType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setError('');
    try {
      const url = editing
        ? `/api/v1/projects/${projectId}/request-types/${editing.id}`
        : `/api/v1/projects/${projectId}/request-types`;
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          description: form.description.trim(),
          icon: form.icon,
          taskType: form.taskType,
          priority: form.priority,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not save request type');
      setEditing(null);
      setForm({ name: '', description: '', icon: 'help', taskType: 'task', priority: 'medium' });
      refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteType = async (id: string) => {
    if (!confirm('Delete this request type? Existing requests are untouched.')) return;
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/request-types/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Could not delete request type');
      }
      refresh();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const seedTemplates = async () => {
    setSeeding(true);
    setError('');
    try {
      for (const t of SEED_TEMPLATES) {
        await fetch(`/api/v1/projects/${projectId}/request-types`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(t),
        });
      }
      refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSeeding(false);
    }
  };

  const startEdit = (t: any) => {
    setEditing(t);
    setForm({
      name: t.name || '',
      description: t.description || '',
      icon: t.icon || 'help',
      taskType: t.taskType || 'task',
      priority: t.priority || 'medium',
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {selected ? selected.name : managing ? 'Manage request types' : `How can we help?`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {selected
              ? `File a request in ${projectName} — the team triages it in Queues.`
              : managing
                ? 'Request types shape the portal form and task defaults.'
                : `Pick what you need in ${projectName}.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(selected || managing) && (
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setManaging(false);
                setEditing(null);
              }}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> All request types
            </button>
          )}
          {!managing && !selected && canManage && (
            <button
              type="button"
              onClick={() => setManaging(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-[#0C66E4]/50 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-semibold transition"
            >
              <Settings2 className="w-3.5 h-3.5" /> Manage
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="text-[11px] text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 p-2.5 rounded-xl">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-xs text-slate-400 py-10 text-center">Loading portal…</p>
      ) : managing ? (
        <div className="space-y-4 max-w-2xl">
          {types.length === 0 && (
            <div className="bg-white dark:bg-black border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl p-6 text-center space-y-3">
              <p className="text-xs font-semibold text-slate-600 dark:text-zinc-400">No request types yet</p>
              <p className="text-[11px] text-slate-400">Start from templates or create a custom one.</p>
              <button
                type="button"
                onClick={seedTemplates}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition"
              >
                {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{seeding ? 'Adding…' : 'Add 4 common types'}</span>
              </button>
            </div>
          )}

          <ul className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl overflow-hidden divide-y divide-[#F4F7FB] dark:divide-zinc-800">
            {types.map((t) => {
              const Icon = ICONS[t.icon] || HelpCircle;
              return (
                <li key={t.id} className="px-4 py-3 flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0C66E4] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-white truncate">{t.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {t.description || `${t.taskType} · ${t.priority} priority`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startEdit(t)}
                    aria-label={`Edit ${t.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#0C66E4] hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteType(t.id)}
                    aria-label={`Delete ${t.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>

          <form onSubmit={saveType} className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 space-y-3 shadow-sm">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              {editing ? `Edit ${editing.name}` : 'New request type'}
            </h4>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1 sm:col-span-2">
                <span>Name</span>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Laptop request"
                  maxLength={80}
                  required
                  className="w-full border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 focus:outline-none focus:border-[#0C66E4]"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1 sm:col-span-2">
                <span>Description</span>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="What is this request for?"
                  maxLength={500}
                  className="w-full border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 focus:outline-none focus:border-[#0C66E4]"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
                <span>Icon</span>
                <select
                  value={form.icon}
                  onChange={(e) => setForm({ ...form, icon: e.target.value })}
                  className="w-full border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 focus:outline-none focus:border-[#0C66E4]"
                >
                  {ICON_OPTS.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
                <span>Creates</span>
                <select
                  value={form.taskType}
                  onChange={(e) => setForm({ ...form, taskType: e.target.value })}
                  className="w-full border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 focus:outline-none focus:border-[#0C66E4] capitalize"
                >
                  {TYPE_OPTS.map((t) => (
                    <option key={t} value={t} className="capitalize">{t}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
                <span>Default priority</span>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="w-full border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 focus:outline-none focus:border-[#0C66E4] capitalize"
                >
                  {PRIORITY_OPTS.map((p) => (
                    <option key={p} value={p} className="capitalize">{p}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex gap-2">
              {editing && (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setForm({ name: '', description: '', icon: 'help', taskType: 'task', priority: 'medium' });
                  }}
                  className="px-4 py-2 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-bold text-slate-500"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={saving || !form.name.trim()}
                className="flex-1 py-2 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{editing ? 'Save changes' : 'Create request type'}</span>
              </button>
            </div>
          </form>
        </div>
      ) : selected ? (
        <div className="max-w-xl">
          {created ? (
            <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-8 text-center space-y-3 shadow-sm">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Request received</h4>
              <p className="text-xs text-slate-500">
                {created.taskKey || created.key ? (
                  <>
                    <span className="font-mono font-semibold text-[#0C66E4]">{created.taskKey || created.key}</span>
                    {' '}is with the team — they triage it in Queues.
                  </>
                ) : (
                  'The team triages it in Queues.'
                )}
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                {onSelectTask && (
                  <button
                    type="button"
                    onClick={() => onSelectTask(created)}
                    className="px-4 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-300 hover:border-[#0C66E4]/50 transition"
                  >
                    View details
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCreated(null);
                    setSelected(null);
                  }}
                  className="px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] text-white rounded-xl text-xs font-bold transition"
                >
                  File another request
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={submitRequest} className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#0C66E4] flex items-center justify-center shrink-0">
                  {(() => {
                    const Icon = ICONS[selected.icon] || HelpCircle;
                    return <Icon className="w-5 h-5" />;
                  })()}
                </span>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{selected.name}</h4>
                  {selected.description && (
                    <p className="text-[11px] text-slate-400">{selected.description}</p>
                  )}
                </div>
              </div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
                <span>What do you need?</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Summarize in one line…"
                  maxLength={500}
                  required
                  autoFocus
                  className="w-full border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 focus:outline-none focus:border-[#0C66E4]"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
                <span>Details</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Anything the team should know…"
                  rows={4}
                  className="w-full border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 focus:outline-none focus:border-[#0C66E4] resize-none"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
                <span>Priority</span>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 focus:outline-none focus:border-[#0C66E4] capitalize"
                >
                  {PRIORITY_OPTS.map((p) => (
                    <option key={p} value={p} className="capitalize">{p}</option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                disabled={submitting || !title.trim()}
                className="w-full py-2.5 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
              >
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>{submitting ? 'Submitting…' : 'Submit request'}</span>
                {!submitting && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </form>
          )}
        </div>
      ) : types.length === 0 ? (
        <div className="py-14 text-center bg-white dark:bg-black border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl space-y-3">
          <HelpCircle className="w-10 h-10 text-slate-300 dark:text-zinc-700 mx-auto" />
          <h4 className="text-sm font-bold text-slate-800 dark:text-white">No request types yet</h4>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Request types turn this space into a help desk — pick a form, file it, the team triages it.
          </p>
          {canManage && (
            <button
              type="button"
              onClick={() => setManaging(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] text-white rounded-xl text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" /> Set up request types
            </button>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {types.map((t) => {
            const Icon = ICONS[t.icon] || HelpCircle;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => openType(t)}
                className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 hover:border-[#0C66E4]/50 dark:hover:border-[#0C66E4]/50 rounded-2xl p-5 text-left shadow-sm hover:shadow transition group"
              >
                <span className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#0C66E4] flex items-center justify-center group-hover:scale-105 transition">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="block mt-3 text-sm font-bold text-slate-900 dark:text-white">{t.name}</span>
                <span className="block mt-1 text-[11px] text-slate-400 line-clamp-2 min-h-[28px]">
                  {t.description || `Creates a ${t.taskType} · ${t.priority} priority`}
                </span>
                <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#0C66E4]">
                  Select <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
