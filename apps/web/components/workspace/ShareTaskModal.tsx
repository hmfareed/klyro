'use client';

import React, { useEffect, useState } from 'react';
import { X, Copy, Check, RefreshCw, Trash2, Link2 } from 'lucide-react';

interface ShareTaskModalProps {
  task: any | null;
  onClose: () => void;
}

// Spec §14-16, §50-51: Share — people with access, keys with permission /
// expiry / max uses, copy link, regenerate, revoke. Existing members keep
// access after regenerate (§50).
export function ShareTaskModal({ task, onClose }: ShareTaskModalProps) {
  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [links, setLinks] = useState<any[]>([]);
  const [permission, setPermission] = useState('view');
  const [expiresInHours, setExpiresInHours] = useState(0);
  const [maxUses, setMaxUses] = useState(0);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const taskId = task?.id || task?._id;

  useEffect(() => {
    if (!taskId) return;
    setNewKey(null);
    fetch(`/api/v1/tasks/${taskId}/collaborators`)
      .then((r) => r.json())
      .then((j) => setCollaborators(j.data || []))
      .catch(() => {});
    fetch(`/api/v1/tasks/${taskId}/share-links`)
      .then((r) => r.json())
      .then((j) => setLinks(j.data || []))
      .catch(() => {});
  }, [taskId]);

  if (!task) return null;

  const refreshLinks = async () => {
    const res = await fetch(`/api/v1/tasks/${taskId}/share-links`);
    if (res.ok) {
      const json = await res.json();
      setLinks(json.data || []);
    }
  };

  const handleCreate = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/share-links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permission, expiresInHours: Number(expiresInHours), maxUses: Number(maxUses) }),
      });
      const json = await res.json();
      if (res.ok) {
        setNewKey(json.data.key);
        refreshLinks();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!confirm('Regenerate the key? Old keys will stop working. Existing collaborators keep access.')) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/share-links/regenerate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permission, expiresInHours: Number(expiresInHours), maxUses: Number(maxUses) }),
      });
      const json = await res.json();
      if (res.ok) {
        setNewKey(json.data.key);
        refreshLinks();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (linkId: string) => {
    await fetch(`/api/v1/tasks/${taskId}/share-links/${linkId}`, { method: 'DELETE' });
    refreshLinks();
  };

  const copyKey = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Share {task.key || 'task'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          {/* People with access */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              People with access
            </h4>
            <div className="space-y-1.5">
              {collaborators.map((c: any) => (
                <div
                  key={c.id || `${c.taskId}-${c.userId}`}
                  className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs"
                >
                  <span className="font-mono text-slate-600 truncate">
                    {(c.userId?.toString?.() || c.userId || '').slice(-6)}
                  </span>
                  <span className="font-semibold text-slate-700 capitalize">
                    {c.role} · {c.source === 'SHARE_KEY' ? 'via key' : c.source?.toLowerCase()}
                  </span>
                </div>
              ))}
              {collaborators.length === 0 && (
                <p className="text-xs text-slate-400 italic">Only you have access.</p>
              )}
            </div>
          </div>

          {/* New key */}
          {newKey && (
            <div className="border border-emerald-200 bg-emerald-50 rounded-2xl p-4 space-y-2">
              <p className="text-xs font-bold text-emerald-800">Task access key</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-sm font-mono font-bold tracking-wider text-slate-900 bg-white border border-emerald-200 rounded-xl px-3 py-2">
                  {newKey}
                </code>
                <button
                  type="button"
                  onClick={() => copyKey(newKey)}
                  className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition"
                  title="Copy key"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-emerald-700">
                Send this key — recipients join via Tasks → Join Task. Raw key is shown once.
              </p>
            </div>
          )}

          {/* Create key */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Create task access key
            </h4>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block text-slate-500 font-medium mb-1">Permission</label>
                <select
                  value={permission}
                  onChange={(e) => setPermission(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-2 py-2 font-semibold text-slate-800 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="view">View</option>
                  <option value="comment">Comment</option>
                  <option value="edit">Edit</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 font-medium mb-1">Expiration</label>
                <select
                  value={expiresInHours}
                  onChange={(e) => setExpiresInHours(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-xl px-2 py-2 font-semibold text-slate-800 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value={0}>Never</option>
                  <option value={1}>1 hour</option>
                  <option value={24}>24 hours</option>
                  <option value={168}>7 days</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 font-medium mb-1">Max uses</label>
                <select
                  value={maxUses}
                  onChange={(e) => setMaxUses(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-xl px-2 py-2 font-semibold text-slate-800 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value={0}>Unlimited</option>
                  <option value={1}>1</option>
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCreate}
                disabled={loading}
                className="flex-1 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 transition flex items-center justify-center gap-1.5"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>{loading ? 'Working…' : 'Generate Key'}</span>
              </button>
              {links.length > 0 && (
                <button
                  type="button"
                  onClick={handleRegenerate}
                  disabled={loading}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:border-slate-300 transition flex items-center gap-1.5"
                  title="Regenerate — old keys stop working"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Regenerate</span>
                </button>
              )}
            </div>
          </div>

          {/* Active links */}
          {links.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Active links
              </h4>
              <div className="space-y-1.5">
                {links
                  .filter((l: any) => !l.revokedAt)
                  .map((l: any) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs"
                    >
                      <span className="font-semibold text-slate-700 capitalize">
                        {l.permission} · {l.useCount}/{l.maxUses === 0 ? '∞' : l.maxUses} uses
                        {l.expiresAt ? ` · expires ${new Date(l.expiresAt).toLocaleDateString()}` : ' · never expires'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRevoke(l.id)}
                        className="flex items-center gap-1 text-rose-600 hover:text-rose-700 font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Revoke</span>
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
