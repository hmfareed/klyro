'use client';

import React, { useEffect, useState } from 'react';
import { MonitorSmartphone, LogOut, Download, Trash2, AlertTriangle, ShieldAlert } from 'lucide-react';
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
    <div className="space-y-6">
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

      {/* ── Two-Factor Authentication Section (§69) ────────────────────────── */}
      <TwoFactorSettings />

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

      {/* ── Security Activity Audit Trail (§58, §71) ────────────────────────── */}
      <SecurityActivityHistory />

      {/* ── Privacy, Data Portability & Account Deletion (§39, §41, §73) ──────── */}
      <PrivacyAndComplianceCard />
    </div>
  );
}

function TwoFactorSettings() {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [setupData, setSetupData] = useState<any>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showDisableModal, setShowDisableModal] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disabling, setDisabling] = useState(false);

  async function check2FA() {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/users/me/2fa');
      if (res.ok) {
        const data = await res.json();
        setEnabled(Boolean(data.enabled));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    check2FA();
  }, []);

  async function startSetup() {
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/v1/users/me/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'setup' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start 2FA setup');
      setSetupData(data);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function confirm2FA(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyCode || verifyCode.length !== 6) {
      setError('Please enter a valid 6-digit code.');
      return;
    }
    setConfirming(true);
    setError('');
    try {
      const res = await fetch('/api/v1/users/me/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm',
          code: verifyCode,
          secretEncrypted: setupData.secretEncrypted,
          recoveryCodeHashes: setupData.recoveryCodeHashes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      setEnabled(true);
      setSuccess('Two-Factor Authentication is now enabled!');
      setSetupData(null);
      setVerifyCode('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setConfirming(false);
    }
  }

  async function disable2FA(e: React.FormEvent) {
    e.preventDefault();
    if (!disablePassword) {
      setError('Password is required.');
      return;
    }
    setDisabling(true);
    setError('');
    try {
      const res = await fetch('/api/v1/users/me/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'disable', password: disablePassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to disable 2FA');
      setEnabled(false);
      setShowDisableModal(false);
      setDisablePassword('');
      setSuccess('Two-Factor Authentication has been disabled.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setDisabling(false);
    }
  }

  return (
    <div className="border-t border-slate-100 pt-5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-slate-900">Two-Factor Authentication (2FA)</h4>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Add an extra layer of security using an authenticator app (Google Authenticator, 1Password, etc.).
          </p>
        </div>
        {!loading && (
          <div>
            {enabled ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Enabled
              </span>
            ) : (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                Disabled
              </span>
            )}
          </div>
        )}
      </div>

      {error && <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>}
      {success && <p className="text-[11px] text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">{success}</p>}

      {!loading && !enabled && !setupData && (
        <button
          type="button"
          onClick={startSetup}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
        >
          Enable 2FA
        </button>
      )}

      {/* Setup In-Progress Card */}
      {setupData && (
        <form onSubmit={confirm2FA} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4 text-xs">
          <h5 className="font-bold text-slate-900">Step 1: Add to your authenticator app</h5>
          <p className="text-slate-600">
            Open your authenticator app and enter this secret key manually:
          </p>
          <div className="bg-white border border-slate-200 rounded-xl p-3 font-mono font-bold text-slate-800 select-all tracking-wider text-center">
            {setupData.secret}
          </div>

          <h5 className="font-bold text-slate-900 pt-2">Step 2: Save your emergency recovery codes</h5>
          <p className="text-slate-600">
            If you ever lose access to your authenticator device, you can use these one-time codes to sign in. Save them now in a safe place.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white border border-slate-200 rounded-xl p-3 font-mono text-[11px] text-slate-700 text-center">
            {setupData.recoveryCodes.map((c: string) => (
              <span key={c} className="bg-slate-50 py-1 px-1.5 rounded font-semibold">{c}</span>
            ))}
          </div>

          <h5 className="font-bold text-slate-900 pt-2">Step 3: Enter the 6-digit confirmation code</h5>
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
              className="border border-slate-200 rounded-xl px-3 py-2 text-center text-sm font-bold tracking-widest bg-white w-32 focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="submit"
              disabled={confirming || verifyCode.length !== 6}
              className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
            >
              {confirming ? 'Activating…' : 'Confirm & Enable 2FA'}
            </button>
            <button
              type="button"
              onClick={() => setSetupData(null)}
              className="px-3 py-2 text-slate-500 hover:text-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Disable 2FA Action */}
      {!loading && enabled && !showDisableModal && (
        <button
          type="button"
          onClick={() => {
            setError('');
            setShowDisableModal(true);
          }}
          className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition"
        >
          Disable 2FA
        </button>
      )}

      {/* Disable Confirmation with Password Re-authentication (§70) */}
      {showDisableModal && (
        <form onSubmit={disable2FA} className="bg-rose-50/50 border border-rose-200 rounded-2xl p-4 space-y-3 text-xs">
          <p className="font-bold text-rose-900">
            Confirm your password to disable Two-Factor Authentication
          </p>
          <input
            type="password"
            placeholder="Enter your current password"
            value={disablePassword}
            onChange={(e) => setDisablePassword(e.target.value)}
            className="w-full max-w-sm border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white focus:outline-none focus:border-rose-500"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={disabling || !disablePassword}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
            >
              {disabling ? 'Disabling…' : 'Disable Two-Factor Authentication'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowDisableModal(false);
                setDisablePassword('');
              }}
              className="px-3 py-2 text-slate-500 hover:text-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function SecurityActivityHistory() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadLogs() {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/users/me/audit-logs');
      if (res.ok) {
        const json = await res.json();
        setLogs(json.data || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs();
  }, []);

  function formatEventTitle(event: string): string {
    switch (event) {
      case 'LOGIN_SUCCESS': return 'Signed in';
      case 'LOGIN_FAILED': return 'Failed sign-in attempt';
      case 'LOGOUT': return 'Signed out';
      case 'PASSWORD_CHANGED': return 'Password changed';
      case 'PASSWORD_RESET_REQUESTED': return 'Password reset requested';
      case 'PASSWORD_RESET_COMPLETED': return 'Password reset completed';
      case 'MFA_ENABLED': return 'Two-factor authentication enabled';
      case 'MFA_DISABLED': return 'Two-factor authentication disabled';
      case 'SESSION_REVOKED': return 'Session terminated';
      default: return event.replace(/_/g, ' ').toLowerCase();
    }
  }

  function getBadgeStyle(event: string, status?: string): string {
    if (status === 'failure' || event === 'LOGIN_FAILED') {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    if (event === 'LOGIN_SUCCESS') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (event.startsWith('MFA_')) {
      return 'bg-purple-50 text-purple-700 border-purple-200';
    }
    return 'bg-blue-50 text-blue-700 border-blue-200';
  }

  return (
    <div className="border-t border-slate-100 pt-5 space-y-3">
      <div>
        <h4 className="text-xs font-bold text-slate-900">Recent Security Activity</h4>
        <p className="text-[11px] text-slate-500 mt-0.5">
          Audit trail of important security actions and sign-ins on your account (§58, §71).
        </p>
      </div>

      {loading ? (
        <p className="text-[11px] text-slate-400">Loading security log…</p>
      ) : logs.length === 0 ? (
        <p className="text-[11px] text-slate-400">No recent security events recorded.</p>
      ) : (
        <ul className="space-y-2">
          {logs.map((log: any) => (
            <li
              key={log.id || log._id}
              className="flex items-center justify-between border border-slate-100 rounded-xl px-3 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${getBadgeStyle(
                    log.event,
                    log.status
                  )}`}
                >
                  {formatEventTitle(log.event)}
                </span>
                <span className="text-[11px] text-slate-500 truncate">
                  {log.actor?.ipMasked ? `IP ${log.actor.ipMasked}` : ''}
                  {log.actor?.userAgent ? ` · ${deviceLabel(log.actor.userAgent)}` : ''}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 flex-shrink-0 ml-2">
                {timeAgo(log.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PrivacyAndComplianceCard() {
  const [downloadingExport, setDownloadingExport] = useState(false);
  const [exportError, setExportError] = useState('');
  const [exportSuccess, setExportSuccess] = useState('');

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function handleExportData() {
    setDownloadingExport(true);
    setExportError('');
    setExportSuccess('');
    try {
      const res = await fetch('/api/v1/users/me/export');
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Failed to generate data export.');
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `klyro-data-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      setExportSuccess('Your data export bundle has downloaded successfully.');
    } catch (err: any) {
      setExportError(err.message || 'Failed to download data export.');
    } finally {
      setDownloadingExport(false);
    }
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (deleteConfirmationText.trim().toUpperCase() !== 'DELETE MY ACCOUNT') {
      setDeleteError("Please type 'DELETE MY ACCOUNT' exactly to confirm.");
      return;
    }

    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch('/api/v1/users/me', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to delete account.');

      // Successfully scrubbed and deleted; redirect to login
      window.location.href = '/auth/login?deleted=1';
    } catch (err: any) {
      setDeleteError(err.message || 'Account deletion failed.');
      setDeleting(false);
    }
  }

  return (
    <div className="border-t border-slate-100 pt-5 space-y-6">
      {/* ── Data Portability (GDPR Art. 20 / CCPA) (§41) ──────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-slate-500" />
              Data Portability & Export
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Download a machine-readable JSON archive of your personal profile, owned workspaces, tasks, roadmaps, meetings, and security activity history (§41).
            </p>
          </div>
        </div>

        {exportError && (
          <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
            {exportError}
          </p>
        )}
        {exportSuccess && (
          <p className="text-[11px] text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
            {exportSuccess}
          </p>
        )}

        <button
          type="button"
          onClick={handleExportData}
          disabled={downloadingExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold shadow-sm transition disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5 text-slate-400" />
          {downloadingExport ? 'Compiling Archive…' : 'Export My Data (JSON)'}
        </button>
      </div>

      {/* ── Danger Zone: Permanent Account Deletion (§39, §70, §73) ─────────────── */}
      <div className="border border-rose-100 bg-rose-50/40 rounded-2xl p-4 space-y-3">
        <div>
          <h4 className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
            Delete Account
          </h4>
          <p className="text-[11px] text-rose-700/80 mt-0.5">
            Permanently delete your Klyro user account and scrub all personal information. This action is irreversible (§39, §73).
          </p>
        </div>

        {!showDeleteModal ? (
          <button
            type="button"
            onClick={() => {
              setDeleteError('');
              setShowDeleteModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Account…
          </button>
        ) : (
          <form onSubmit={handleDeleteAccount} className="bg-white border border-rose-200 rounded-xl p-4 space-y-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 space-y-1">
                <p className="font-bold text-rose-950">Irreversible Action</p>
                <p className="text-[11px] text-slate-500">
                  Deleting your account will immediately terminate all active sessions across all devices, revoke workspace memberships, and anonymize your personal data.
                </p>
              </div>
            </div>

            {deleteError && (
              <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
                {deleteError}
              </p>
            )}

            <div className="space-y-2 pt-1">
              <label className="text-[11px] font-semibold text-slate-700 block space-y-1">
                <span>Enter your password to verify ownership (§70)</span>
                <input
                  type="password"
                  placeholder="Your current password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-rose-500"
                />
              </label>

              <label className="text-[11px] font-semibold text-slate-700 block space-y-1">
                <span>Type <strong className="text-rose-600 font-mono">DELETE MY ACCOUNT</strong> to confirm</span>
                <input
                  type="text"
                  placeholder="DELETE MY ACCOUNT"
                  value={deleteConfirmationText}
                  onChange={(e) => setDeleteConfirmationText(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-rose-500"
                />
              </label>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={deleting || deleteConfirmationText.trim().toUpperCase() !== 'DELETE MY ACCOUNT'}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition"
              >
                {deleting ? 'Deleting Account…' : 'Permanently Delete My Account'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletePassword('');
                  setDeleteConfirmationText('');
                  setDeleteError('');
                }}
                className="px-3 py-2 text-slate-500 hover:text-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}


