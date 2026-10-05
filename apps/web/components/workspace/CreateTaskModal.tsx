'use client';

import React, { useState, useEffect } from 'react';
import { X, Plus } from 'lucide-react';

interface CreateTaskModalProps {
  open: boolean;
  projects: any[];
  defaultProjectId?: string | null;
  defaultStatus?: string;
  workspaceId: string | null;
  onClose: () => void;
  onCreated: (task: any) => void;
}

// Spec §4: Create Task Modal — title + description + optional project +
// status + priority + assignee + due date. Advanced props after creation.
export function CreateTaskModal({
  open,
  projects,
  defaultProjectId,
  defaultStatus,
  workspaceId,
  onClose,
  onCreated,
}: CreateTaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState<string>(defaultProjectId || '');
  const [teamId, setTeamId] = useState<string>('');
  const [spaceTeams, setSpaceTeams] = useState<any[]>([]);
  const [status, setStatus] = useState(defaultStatus || 'backlog');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // The modal stays mounted across opens — reseed every field on open so the
  // Project dropdown auto-detects the space you're in (and never shows a
  // stale selection from a previous open). Unknown ids fall back to personal.
  useEffect(() => {
    if (!open) return;
    const ids = new Set((projects || []).map((p: any) => String(p.id || p._id)));
    setProjectId(defaultProjectId && ids.has(String(defaultProjectId)) ? defaultProjectId : '');
    setStatus(defaultStatus || 'backlog');
    setTitle('');
    setDescription('');
    setPriority('medium');
    setDueDate('');
    setTeamId('');
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!projectId) {
      setSpaceTeams([]);
      setTeamId('');
      return;
    }
    fetch(`/api/v1/projects/${projectId}/teams`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => setSpaceTeams(j.data || []))
      .catch(() => setSpaceTeams([]));
  }, [projectId]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Give your task a title.');
      return;
    }
    if (!workspaceId) {
      setError('No workspace selected.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          projectId: projectId || undefined,
          teamId: teamId || undefined,
          status,
          priority,
          dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message || json.error || 'Failed to create task.');
        return;
      }
      onCreated(json.data);
      setTitle('');
      setDescription('');
      setDueDate('');
      setTeamId('');
      onClose();
    } catch {
      setError('Failed to create task. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Create Task</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
              autoFocus
              className="w-full text-sm font-semibold text-slate-900 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add context, acceptance criteria…"
              className="w-full text-xs text-slate-800 border border-slate-200 rounded-xl p-3 focus:outline-none focus:border-primary leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-primary"
              >
                <option value="">No project (personal)</option>
                {projects.map((p) => (
                  <option key={p.id || p._id} value={p.id || p._id}>
                    {(p.key || 'KLY') + ' · ' + p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-primary"
              >
                <option value="backlog">Backlog</option>
                <option value="planned">Planned</option>
                <option value="ready">Ready</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="in_review">In Review</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-primary"
              >
                <option value="none">No Priority</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Due date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-primary"
              />
            </div>
            {spaceTeams.length > 0 && (
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-500 mb-1">Sub-Team</label>
                <select
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-primary"
                >
                  <option value="">No sub-team assigned</option>
                  {spaceTeams.map((t) => (
                    <option key={t.id || t._id} value={t.id || t._id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-primary hover:bg-primary-hover disabled:opacity-50 shadow-md transition flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{submitting ? 'Creating…' : 'Create Task'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
