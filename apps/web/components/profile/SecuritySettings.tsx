'use client';

import React, { useEffect, useState } from 'react';
import { MonitorSmartphone, LogOut } from 'lucide-react';
import { timeAgo } from './ProfileContent';

function deviceLabel(ua: string) {
  if (!ua) return 'Unknown device';
  const parts: string[] = [];
  if (/windows/i.test(ua)) parts.push('Windows');
  else if (/mac os|macintosh/i.test(ua)) parts.push('macOS');
  else if (/android/i.test(ua)) parts.push('Android');
  else if (/iphone|ipad|ios/i.test(ua)) parts.push('iOS');
  else if (/linux/i.test(ua)) parts.push('Linux');
  if (/chrome/i.test(ua) && !/edg/i.test(ua)) parts.push('Chrome');
  else if (/edg/i.test(ua)) parts.push('Edge');
  else if (/firefox/i.test(ua)) parts.push('Firefox');
  else if (/safari/i.test(ua)) parts.push('Safari');
  return parts.length > 0 ? parts.join(' · ') : ua.slice(0, 48);
}

/** Password change + active sessions (§48). */
export function SecuritySettingsCard() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [revoking, setRevoking] = useState(false);

  async function loadSessions() {
    setLoadingSessions(true);
    try {
      const res = await fetch('/api/v1/users/me/sessions');
      const json = await res.json();
      if (res.ok) setSessions(json.data || []);
    } finally {
      setLoadingSessions(false);
    }
  }

  useEffect(() => {
    loadSessions();
  }, []);

  async function change(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setDone(false);
    if (next !== confirm) {
      setError('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/v1/users/me/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Change failed');
      setCurrent('');
      setNext('');
      setConfirm('');
      setDone(true);
      loadSessions();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function revokeOthers() {
    setRevoking(true);
    try {
      const res = await fetch('/api/v1/users/me/sessions/revoke-others', { method: 'POST' });
      if (!res.ok) throw new Error('Revoke failed');
      loadSessions();
    } finally {
      setRevoking(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={change} className="space-y-2.5">
        <h4 className="text-xs font-bold">Change Password</h4>
        <label className="text-xs font-semibold text-slate-600 space-y-1 block">
          <span>Current password</span>
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="text-xs font-semibold text-slate-600 space-y-1 block">
            <span>New password</span>
            <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1 block">
            <span>Confirm new</span>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
        </div>
        {error && <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>}
        {done && <p className="text-[11px] text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">Password changed. Other sessions were signed out.</p>}
        <button type="submit" disabled={saving || !current || next.length < 8 || !confirm} className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition">
          {saving ? 'Changing…' : 'Change Password'}
        </button>
      </form>

      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-bold">Active Sessions</h4>
          {sessions.length > 1 && (
            <button type="button" onClick={revokeOthers} disabled={revoking} className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 disabled:opacity-60">
              <LogOut className="w-3 h-3" /> {revoking ? 'Signing out…' : 'Sign out all other sessions'}
            </button>
          )}
        </div>
        {loadingSessions ? (
          <p className="text-[11px] text-slate-400">Loading sessions…</p>
        ) : sessions.length === 0 ? (
          <p className="text-[11px] text-slate-400">No active sessions found.</p>
        ) : (
          <ul className="space-y-2">
            {sessions.map((s: any) => (
              <li key={s.id} className="flex items-center gap-2.5 border border-slate-100 rounded-xl px-3 py-2.5">
                <span className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center flex-shrink-0">
                  <MonitorSmartphone className="w-4 h-4 text-slate-400" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold truncate">
                    {deviceLabel(s.userAgent)}
                    {s.current && <span className="ml-1.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 rounded-full px-1.5 py-0.5">This device</span>}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {s.ip ? `${s.ip} · ` : ''}Active {timeAgo(s.lastSeenAt)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
