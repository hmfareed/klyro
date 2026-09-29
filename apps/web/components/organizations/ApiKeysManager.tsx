'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Key,
  Plus,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  Shield,
  Clock,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  X,
  Loader2,
} from 'lucide-react';
import type { ApiKeyResponse, ApiKeyCreatedResponse, ApiKeyScope } from '@klyro/types';
import { API_KEY_SCOPES } from '@klyro/types';

// ─── Scope display config ─────────────────────────────────────────────────────

const SCOPE_META: Record<ApiKeyScope, { label: string; description: string; group: string }> = {
  'tasks:read':          { label: 'Tasks — Read',          description: 'List and view tasks',                        group: 'Tasks' },
  'tasks:write':         { label: 'Tasks — Write',         description: 'Create, update, and delete tasks',          group: 'Tasks' },
  'projects:read':       { label: 'Projects — Read',       description: 'List and view projects',                    group: 'Projects' },
  'projects:write':      { label: 'Projects — Write',      description: 'Create and update projects',                group: 'Projects' },
  'roadmaps:read':       { label: 'Roadmaps — Read',       description: 'View roadmaps and canvas items',            group: 'Roadmaps' },
  'roadmaps:write':      { label: 'Roadmaps — Write',      description: 'Edit roadmap items and connections',        group: 'Roadmaps' },
  'members:read':        { label: 'Members — Read',        description: 'List organization members',                 group: 'Organization' },
  'teams:read':          { label: 'Teams — Read',          description: 'List and view teams',                       group: 'Organization' },
  'organizations:read':  { label: 'Organization — Read',   description: 'View organization details and settings',    group: 'Organization' },
  'webhooks:manage':     { label: 'Webhooks — Manage',     description: 'Create, update, and delete webhooks',       group: 'Advanced' },
};

const SCOPE_GROUPS = ['Tasks', 'Projects', 'Roadmaps', 'Organization', 'Advanced'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso: string | null): string {
  if (!iso) return 'Never';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(new Date(iso));
}

function isExpired(key: ApiKeyResponse): boolean {
  return Boolean(key.expiresAt && new Date(key.expiresAt) < new Date());
}

function keyStatus(key: ApiKeyResponse): { label: string; color: string } {
  if (key.revokedAt) return { label: 'Revoked',  color: 'text-red-600 bg-red-50 border-red-200' };
  if (isExpired(key)) return { label: 'Expired',  color: 'text-amber-600 bg-amber-50 border-amber-200' };
  return              { label: 'Active',   color: 'text-emerald-600 bg-emerald-50 border-emerald-200' };
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function CopyButton({ text, className = '' }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className={`flex items-center gap-1.5 text-xs font-medium transition ${className}`}
      aria-label="Copy to clipboard"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied!' : 'Copy'}
    </button>
  );
}

// ─── New Key Banner (shown once after creation) ───────────────────────────────

function NewKeyBanner({ rawKey, onDismiss }: { rawKey: string; onDismiss: () => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 mb-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-amber-900">Save your API key — it won't be shown again</p>
          <p className="text-xs text-amber-700 mt-0.5">
            Copy this key now. If you lose it, revoke it and create a new one.
          </p>
          <div className="mt-3 flex items-center gap-2 bg-white border border-amber-200 rounded-lg px-3 py-2">
            <code className="flex-1 text-xs font-mono text-slate-800 truncate">
              {show ? rawKey : rawKey.slice(0, 18) + '•'.repeat(rawKey.length - 18)}
            </code>
            <button onClick={() => setShow(s => !s)} className="text-slate-400 hover:text-slate-600 transition">
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <CopyButton text={rawKey} className="text-amber-700 hover:text-amber-900" />
          </div>
        </div>
        <button onClick={onDismiss} className="text-amber-500 hover:text-amber-700 transition">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// ─── Key Row ──────────────────────────────────────────────────────────────────

function ApiKeyRow({
  apiKey,
  onRevoke,
}: {
  apiKey: ApiKeyResponse;
  onRevoke: (keyId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [revoking, setRevoking]     = useState(false);
  const status = keyStatus(apiKey);
  const inactive = Boolean(apiKey.revokedAt) || isExpired(apiKey);

  const handleRevoke = async () => {
    setRevoking(true);
    try {
      await onRevoke(apiKey.id);
    } finally {
      setRevoking(false);
      setConfirming(false);
    }
  };

  return (
    <div className={`border rounded-xl transition ${inactive ? 'border-slate-200 bg-slate-50/50 opacity-70' : 'border-slate-200 bg-white'}`}>
      {/* Header row */}
      <div className="flex items-center gap-3 px-4 py-3">
        <Key className={`w-4 h-4 shrink-0 ${inactive ? 'text-slate-400' : 'text-blue-500'}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-900 truncate">{apiKey.name}</span>
            <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded-full border ${status.color}`}>
              {status.label}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
            <code className="text-xs text-slate-500 font-mono">{apiKey.prefix}••••••••</code>
            <span className="text-xs text-slate-400">
              Last used: {formatDate(apiKey.lastUsedAt)}
            </span>
            {apiKey.expiresAt && (
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Expires {formatDate(apiKey.expiresAt)}
              </span>
            )}
          </div>
        </div>
        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {!inactive && !confirming && (
            <button
              onClick={() => setConfirming(true)}
              className="flex items-center gap-1.5 text-xs font-medium text-red-500 hover:text-red-700 hover:bg-red-50 px-2.5 py-1.5 rounded-lg transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Revoke
            </button>
          )}
          {confirming && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600">Are you sure?</span>
              <button
                onClick={handleRevoke}
                disabled={revoking}
                className="flex items-center gap-1 text-xs font-semibold text-white bg-red-500 hover:bg-red-600 disabled:opacity-60 px-2.5 py-1.5 rounded-lg transition"
              >
                {revoking && <Loader2 className="w-3 h-3 animate-spin" />}
                Yes, revoke
              </button>
              <button
                onClick={() => setConfirming(false)}
                className="text-xs font-medium text-slate-500 hover:text-slate-700 px-2 py-1.5 rounded-lg transition"
              >
                Cancel
              </button>
            </div>
          )}
          <button
            onClick={() => setExpanded(e => !e)}
            className="text-slate-400 hover:text-slate-600 transition p-1"
            aria-label={expanded ? 'Collapse' : 'Expand'}
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-slate-100 px-4 py-3 space-y-3">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Scopes</p>
            <div className="flex flex-wrap gap-1.5">
              {apiKey.scopes.map(scope => (
                <span
                  key={scope}
                  className="text-xs font-medium px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-100 rounded-full"
                >
                  {SCOPE_META[scope]?.label ?? scope}
                </span>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs text-slate-500">
            <span>Created: {formatDate(apiKey.createdAt)}</span>
            {apiKey.revokedAt && <span className="text-red-500">Revoked: {formatDate(apiKey.revokedAt)}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Create Key Dialog ────────────────────────────────────────────────────────

interface CreateKeyDialogProps {
  organizationId: string;
  onCreated: (key: ApiKeyCreatedResponse) => void;
  onClose:   () => void;
}

function CreateKeyDialog({ organizationId, onCreated, onClose }: CreateKeyDialogProps) {
  const [name,     setName]     = useState('');
  const [scopes,   setScopes]   = useState<Set<ApiKeyScope>>(new Set());
  const [expires,  setExpires]  = useState<'never' | '30d' | '90d' | '1y' | 'custom'>('never');
  const [customDate, setCustomDate] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState<string | null>(null);

  const toggleScope = (scope: ApiKeyScope) => {
    setScopes(prev => {
      const next = new Set(prev);
      next.has(scope) ? next.delete(scope) : next.add(scope);
      return next;
    });
  };

  const selectGroup = (group: string) => {
    const groupScopes = (API_KEY_SCOPES as readonly ApiKeyScope[]).filter(
      s => SCOPE_META[s].group === group
    );
    setScopes(prev => {
      const next = new Set(prev);
      const allSelected = groupScopes.every(s => prev.has(s));
      groupScopes.forEach(s => allSelected ? next.delete(s) : next.add(s));
      return next;
    });
  };

  const computeExpiresAt = (): string | null => {
    const now = new Date();
    if (expires === 'never') return null;
    if (expires === '30d')   { now.setDate(now.getDate() + 30); return now.toISOString(); }
    if (expires === '90d')   { now.setDate(now.getDate() + 90); return now.toISOString(); }
    if (expires === '1y')    { now.setFullYear(now.getFullYear() + 1); return now.toISOString(); }
    if (expires === 'custom' && customDate) return new Date(customDate).toISOString();
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Name is required'); return; }
    if (scopes.size === 0) { setError('Select at least one scope'); return; }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/api-keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          scopes: Array.from(scopes),
          expiresAt: computeExpiresAt(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? json.error ?? 'Failed to create key');
        return;
      }
      onCreated(json.data as ApiKeyCreatedResponse);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">Create API Key</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Name */}
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">Key name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. CI/CD Pipeline, Zapier Integration"
              maxLength={100}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition"
            />
          </div>

          {/* Scopes */}
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-2">Permissions (scopes)</label>
            <p className="text-xs text-slate-500 mb-3">Select the minimum scopes this key needs.</p>
            <div className="space-y-3">
              {SCOPE_GROUPS.map(group => {
                const groupScopes = (API_KEY_SCOPES as readonly ApiKeyScope[]).filter(
                  s => SCOPE_META[s].group === group
                );
                const allSelected = groupScopes.every(s => scopes.has(s));
                return (
                  <div key={group} className="border border-slate-100 rounded-xl p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">{group}</span>
                      <button
                        type="button"
                        onClick={() => selectGroup(group)}
                        className="text-xs text-blue-500 hover:text-blue-700 font-medium transition"
                      >
                        {allSelected ? 'Deselect all' : 'Select all'}
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {groupScopes.map(scope => (
                        <label key={scope} className="flex items-start gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={scopes.has(scope)}
                            onChange={() => toggleScope(scope)}
                            className="mt-0.5 w-4 h-4 accent-blue-600 rounded"
                          />
                          <div>
                            <span className="text-sm font-medium text-slate-800">{SCOPE_META[scope].label}</span>
                            <p className="text-xs text-slate-500">{SCOPE_META[scope].description}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Expiry */}
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">Expiration</label>
            <select
              value={expires}
              onChange={e => setExpires(e.target.value as any)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 transition"
            >
              <option value="never">No expiration</option>
              <option value="30d">30 days</option>
              <option value="90d">90 days</option>
              <option value="1y">1 year</option>
              <option value="custom">Custom date…</option>
            </select>
            {expires === 'custom' && (
              <input
                type="datetime-local"
                value={customDate}
                onChange={e => setCustomDate(e.target.value)}
                min={new Date().toISOString().slice(0, 16)}
                className="mt-2 w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 transition"
              />
            )}
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit as any}
            disabled={loading || !name.trim() || scopes.size === 0}
            className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition shadow-sm"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Generate key
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface ApiKeysManagerProps {
  organizationId: string;
}

export function ApiKeysManager({ organizationId }: ApiKeysManagerProps) {
  const [keys,       setKeys]       = useState<ApiKeyResponse[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState<string | null>(null);
  const [creating,   setCreating]   = useState(false);
  const [newKey,     setNewKey]     = useState<ApiKeyCreatedResponse | null>(null);

  const fetchKeys = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`/api/v1/organizations/${organizationId}/api-keys`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to load keys');
      setKeys(json.data ?? []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => { fetchKeys(); }, [fetchKeys]);

  const handleCreated = (created: ApiKeyCreatedResponse) => {
    setCreating(false);
    setNewKey(created);
    setKeys(prev => [created, ...prev]);
  };

  const handleRevoke = async (keyId: string) => {
    const res  = await fetch(`/api/v1/organizations/${organizationId}/api-keys/${keyId}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error ?? 'Failed to revoke key');
    setKeys(prev => prev.map(k => k.id === keyId ? json.data : k));
  };

  const activeKeys  = keys.filter(k => !k.revokedAt && !(k.expiresAt && new Date(k.expiresAt) < new Date()));
  const inactiveKeys = keys.filter(k => k.revokedAt || (k.expiresAt && new Date(k.expiresAt) < new Date()));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-500" />
            API Keys
          </h3>
          <p className="text-sm text-slate-500 mt-0.5">
            Programmatic access to Klyro via REST API. Keys are scoped per organization.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New key
        </button>
      </div>

      {/* Rate / usage info */}
      <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-500 space-y-0.5">
        <p><span className="font-semibold text-slate-700">Rate limits:</span> 500 reads/min · 200 writes/min per key</p>
        <p><span className="font-semibold text-slate-700">Authentication:</span> <code className="bg-slate-100 px-1 rounded">Authorization: Bearer kly_live_…</code></p>
        <p><span className="font-semibold text-slate-700">Docs:</span>{' '}
          <a href="https://docs.klyro.com/api" target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">
            docs.klyro.com/api
          </a>
        </p>
      </div>

      {/* New key banner */}
      {newKey && (
        <NewKeyBanner rawKey={newKey.rawKey} onDismiss={() => setNewKey(null)} />
      )}

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-8">
          <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Active keys */}
      {!loading && activeKeys.length > 0 && (
        <div className="space-y-2">
          {activeKeys.map(k => (
            <ApiKeyRow key={k.id} apiKey={k} onRevoke={handleRevoke} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && keys.length === 0 && !error && (
        <div className="text-center py-10 text-sm text-slate-400">
          <Key className="w-8 h-8 mx-auto mb-3 text-slate-300" />
          <p className="font-medium text-slate-500">No API keys yet</p>
          <p className="mt-1">Create a key to integrate Klyro with your CI/CD pipeline, scripts, or external tools.</p>
        </div>
      )}

      {/* Revoked / Expired keys (collapsed section) */}
      {!loading && inactiveKeys.length > 0 && (
        <details className="group">
          <summary className="text-xs font-medium text-slate-400 cursor-pointer select-none hover:text-slate-600 transition list-none flex items-center gap-1">
            <ChevronDown className="w-3.5 h-3.5 group-open:rotate-180 transition-transform" />
            {inactiveKeys.length} revoked / expired {inactiveKeys.length === 1 ? 'key' : 'keys'}
          </summary>
          <div className="mt-2 space-y-2 opacity-70">
            {inactiveKeys.map(k => (
              <ApiKeyRow key={k.id} apiKey={k} onRevoke={handleRevoke} />
            ))}
          </div>
        </details>
      )}

      {/* Create dialog */}
      {creating && (
        <CreateKeyDialog
          organizationId={organizationId}
          onCreated={handleCreated}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  );
}
