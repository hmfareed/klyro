'use client';

import React, { useEffect, useState } from 'react';
import { X, Copy, Check, RefreshCw, Trash2, Link2, Users } from 'lucide-react';

interface ShareProjectModalProps {
  project: any | null;
  onClose: () => void;
  onLeft?: (projectId: string) => void;
  // Raw permanent key, present only right after creation/rotation.
  initialKey?: string | null;
}

// Share a project: members with roles, plus KLY-<OWNER>-PROJ-… join keys.
// Anyone joining with a key sees all the project's tasks and roadmaps.
export function ShareProjectModal({ project, onClose, onLeft, initialKey }: ShareProjectModalProps) {
  const [members, setMembers] = useState<any[]>([]);
  const [links, setLinks] = useState<any[]>([]);
  const [primary, setPrimary] = useState<any | null>(null);
  const [role, setRole] = useState('contributor');
  const [expiresInHours, setExpiresInHours] = useState(0);
  const [maxUses, setMaxUses] = useState(0);
  const [newKey, setNewKey] = useState<string | null>(initialKey || null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const projectId = project?.id || project?._id;

  const refreshAll = async () => {
    if (!projectId) return;
    const [mRes, lRes, pRes] = await Promise.all([
      fetch(`/api/v1/projects/${projectId}/members`),
      fetch(`/api/v1/projects/${projectId}/share-links`),
      fetch(`/api/v1/projects/${projectId}/primary-key`),
    ]);
    if (mRes.ok) {
      const json = await mRes.json();
      setMembers(json.data || []);
    }
    if (lRes.ok) {
      const json = await lRes.json();
      setLinks(json.data || []);
    }
    if (pRes.ok) {
      const json = await pRes.json();
      setPrimary(json.data || null);
    }
  };

  useEffect(() => {
    if (!projectId) return;
    setNewKey(initialKey || null);
    setError('');
    refreshAll().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  if (!project) return null;

  const refreshLinks = async () => {
    const res = await fetch(`/api/v1/projects/${projectId}/share-links`);
    if (res.ok) {
      const json = await res.json();
      setLinks(json.data || []);
    }
  };

  const handleCreate = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/share-links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, expiresInHours: Number(expiresInHours), maxUses: Number(maxUses) }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not create key.');
        return;
      }
      setNewKey(json.data.key);
      refreshLinks();
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!confirm('Regenerate the key? Old keys will stop working. Existing members keep access.')) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/share-links/regenerate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, expiresInHours: Number(expiresInHours), maxUses: Number(maxUses) }),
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

  // Permanent project key: shown once when (re)generated, like an API key.
  // Rotating keeps all existing members.
  const handlePrimaryRotate = async () => {
    if (primary && !confirm('Generate a new project key? The current key will stop working. Existing members keep access.')) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/primary-key`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not generate project key.');
        return;
      }
      setNewKey(json.data.key);
      refreshAll();
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (linkId: string) => {
    await fetch(`/api/v1/projects/${projectId}/share-links/${linkId}`, { method: 'DELETE' });
    refreshLinks();
  };

  const handleRemoveMember = async (userId: string) => {
    if (!confirm('Remove this member from the project?')) return;
    const res = await fetch(`/api/v1/projects/${projectId}/members/${userId}`, { method: 'DELETE' });
    if (res.ok) refreshAll();
    else {
      const json = await res.json().catch(() => ({}));
      setError(json.error || 'Could not remove member.');
    }
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    const res = await fetch(`/api/v1/projects/${projectId}/members/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: newRole }),
    });
    if (res.ok) refreshAll();
    else {
      const json = await res.json().catch(() => ({}));
      setError(json.error || 'Could not change role.');
    }
  };

  const handleLeave = async () => {
    if (!confirm('Leave this project? You will lose access unless invited again.')) return;
    const res = await fetch(`/api/v1/projects/${projectId}/leave`, { method: 'POST' });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      onLeft?.(projectId);
      onClose();
    } else {
      setError(json.error || 'Could not leave project.');
    }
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
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <span
              className="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-bold text-white"
              style={{ backgroundColor: project.color || '#2563EB' }}
            >
              {project.name?.slice(0, 1).toUpperCase()}
            </span>
            <span>
              Share {project.key || 'project'} · {project.name}
            </span>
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
          {/* Members */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>Members ({members.length})</span>
            </h4>
            <div className="space-y-1.5">
              {members.map((m: any) => {
                const uid = m.userId?.toString?.() || m.userId;
                return (
                  <div
                    key={m.id || `${m.projectId}-${uid}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs"
                  >
                    <span className="font-semibold text-slate-800 truncate min-w-0">
                      {m.user?.name || m.user?.username || m.user?.email || `…${(uid || '').slice(-6)}`}
                    </span>
                    <span className="flex items-center gap-1.5 flex-shrink-0">
                      <select
                        value={m.role}
                        onChange={(e) => handleRoleChange(uid, e.target.value)}
                        className="bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-[11px] font-semibold text-slate-700 focus:outline-none focus:border-[#2563EB] capitalize"
                        title="Change role"
                      >
                        <option value="owner">Owner</option>
                        <option value="maintainer">Maintainer</option>
                        <option value="contributor">Contributor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(uid)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Remove member"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  </div>
                );
              })}
              {members.length === 0 && (
                <p className="text-xs text-slate-400 italic">Only you are here.</p>
              )}
            </div>
          </div>

          {/* Permanent project key */}
          <div className="border border-slate-200 rounded-2xl p-4 space-y-2 bg-slate-50/50">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Project key (permanent)
            </h4>
            {primary ? (
              <>
                <p className="text-xs text-slate-600">
                  Active · <span className="font-semibold capitalize">{primary.role}</span> access ·{' '}
                  {primary.usedCount || 0} joins
                  {primary.createdAt ? ` · since ${new Date(primary.createdAt).toLocaleDateString()}` : ''}
                </p>
                <button
                  type="button"
                  onClick={handlePrimaryRotate}
                  disabled={loading}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 disabled:opacity-50 transition flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{loading ? 'Working…' : 'Rotate key'}</span>
                </button>
              </>
            ) : (
              <>
                <p className="text-xs text-slate-500">
                  This project has no key yet (created before keys existed).
                </p>
                <button
                  type="button"
                  onClick={handlePrimaryRotate}
                  disabled={loading}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 transition"
                >
                  {loading ? 'Working…' : 'Generate project key'}
                </button>
              </>
            )}
          </div>

          {/* New key */}
          {newKey && (
            <div className="border border-emerald-200 bg-emerald-50 rounded-2xl p-4 space-y-2">
              <p className="text-xs font-bold text-emerald-800">Project join key</p>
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
                Anyone with this key joins the project and sees all its tasks and roadmaps. Shown once.
              </p>
            </div>
          )}

          {/* Create key */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Create join key
            </h4>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block text-slate-500 font-medium mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-2 py-2 font-semibold text-slate-800 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="viewer">Viewer</option>
                  <option value="contributor">Contributor</option>
                  <option value="maintainer">Maintainer</option>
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
              {links.filter((l: any) => l.status === 'pending').length > 0 && (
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
          {links.filter((l: any) => l.status === 'pending').length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Active keys
              </h4>
              <div className="space-y-1.5">
                {links
                  .filter((l: any) => l.status === 'pending')
                  .map((l: any) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs"
                    >
                      <span className="font-semibold text-slate-700 capitalize">
                        {l.role} · {l.usedCount}/{l.maxUses === 0 ? '∞' : l.maxUses} uses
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

          {error && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={handleLeave}
              className="text-xs font-semibold text-slate-500 hover:text-rose-600 transition"
            >
              Leave project
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
