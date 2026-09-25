'use client';

import React, { useState } from 'react';
import { X, KeyRound, CheckCircle2, FolderKanban } from 'lucide-react';

interface JoinModalProps {
  open: boolean;
  onClose: () => void;
  onJoinedProject: (project: any) => void;
  onJoinedTask: (task: any) => void;
}

// One join box: KLY-<OWNER>-PROJ-… joins the whole project (tasks + roadmaps),
// KLY-TASK-… joins a single task.
export function JoinModal({ open, onClose, onJoinedProject, onJoinedTask }: JoinModalProps) {
  const [key, setKey] = useState('');
  const [preview, setPreview] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handlePreview = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!key.trim()) return;
    setLoading(true);
    setError('');
    setPreview(null);
    try {
      const res = await fetch('/api/v1/join/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: key.trim().toUpperCase() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Invalid key.');
        return;
      }
      setPreview(json.data);
    } catch {
      setError('Could not validate the key. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    setJoining(true);
    setError('');
    try {
      const res = await fetch('/api/v1/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: key.trim().toUpperCase() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not join.');
        return;
      }
      if (json.data?.kind === 'project') {
        onJoinedProject(json.data.project);
      } else {
        onJoinedTask(json.data?.task || json.data);
      }
      setKey('');
      setPreview(null);
      onClose();
    } catch {
      setError('Could not join. Try again.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#2563EB]" />
            <span>Join with key</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <form onSubmit={handlePreview} className="space-y-3">
            <label className="block text-xs font-medium text-slate-500">
              Enter a project key (<span className="font-mono">KLY-OWNER-PROJ-…</span>) to join the whole
              project, or a task key (<span className="font-mono">KLY-TASK-…</span>) for one task.
            </label>
            <input
              type="text"
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase())}
              placeholder="KLY-OWNER-PROJ-…"
              autoFocus
              className="w-full text-sm font-mono font-bold tracking-wider text-slate-900 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#2563EB] uppercase"
            />
            {!preview && (
              <button
                type="submit"
                disabled={loading || !key.trim()}
                className="w-full px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 transition"
              >
                {loading ? 'Checking…' : 'Continue'}
              </button>
            )}
          </form>

          {error && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          {preview && (
            <div className="border border-emerald-100 bg-emerald-50/50 rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-xs font-bold">
                  {preview.kind === 'project' ? 'Project Found' : 'Task Found'}
                </span>
              </div>
              {preview.kind === 'project' ? (
                <>
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <FolderKanban className="w-4 h-4 text-[#2563EB]" />
                    <span>{preview.project.name}</span>
                  </p>
                  <p className="text-xs font-bold text-[#2563EB]">{preview.project.key}</p>
                  {preview.project.description && (
                    <p className="text-xs text-slate-500 line-clamp-2">{preview.project.description}</p>
                  )}
                  <p className="text-xs text-slate-500">
                    You&apos;ll join as <span className="font-semibold capitalize">{preview.role}</span> and
                    see all tasks and roadmaps.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs font-bold text-[#2563EB]">{preview.task.key}</p>
                  <p className="text-sm font-bold text-slate-900">{preview.task.title}</p>
                  <p className="text-xs text-slate-500">
                    Access: <span className="font-semibold capitalize">{preview.role}</span>
                  </p>
                </>
              )}
              {preview.alreadyMember ? (
                <p className="text-xs font-medium text-slate-600">
                  You already have access.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleJoin}
                  disabled={joining}
                  className="w-full px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition"
                >
                  {joining ? 'Joining…' : preview.kind === 'project' ? 'Join Project' : 'Join Task'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
