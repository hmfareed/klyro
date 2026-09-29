'use client';

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  width = 'max-w-md',
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div
        className={`relative bg-white rounded-2xl shadow-xl w-full ${width} max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="px-5 pt-4 pb-3 border-b border-[#EDF1F7]">
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="px-5 pb-5 pt-1 flex gap-2">{footer}</div>}
      </div>
    </div>
  );
}

/** Shared destructive confirmation with an optional typed phrase (§44). */
export function ConfirmDialog({
  title,
  body,
  confirmLabel = 'Confirm',
  confirmPhrase,
  passwordRequired,
  destructive,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  confirmLabel?: string;
  /** When set, the user must type this exact text to enable the button. */
  confirmPhrase?: string;
  passwordRequired?: boolean;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: (secrets: { confirmation: string; password: string }) => Promise<void> | void;
}) {
  const [phrase, setPhrase] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const phraseOk = !confirmPhrase || phrase.trim().toUpperCase() === confirmPhrase.toUpperCase();
  const canConfirm = phraseOk && (!passwordRequired || password.length > 0) && !busy;

  async function run() {
    setBusy(true);
    setError('');
    try {
      await onConfirm({ confirmation: phrase, password });
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={title}
      onClose={busy ? () => {} : onCancel}
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-60 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={run}
            disabled={!canConfirm}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold text-white disabled:opacity-50 transition ${
              destructive ? 'bg-[#EF4444] hover:bg-[#DC2626]' : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
            }`}
          >
            {busy ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Working…
              </span>
            ) : (
              confirmLabel
            )}
          </button>
        </>
      }
    >
      <p className="text-xs text-slate-600 leading-relaxed">{body}</p>

      {confirmPhrase && (
        <label className="block mt-4 text-xs font-semibold text-slate-600 space-y-1">
          <span>Type <code className="text-[#2563EB]">{confirmPhrase}</code> to confirm</span>
          <input
            value={phrase}
            onChange={(e) => setPhrase(e.target.value)}
            autoComplete="off"
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
          />
        </label>
      )}

      {passwordRequired && (
        <label className="block mt-4 text-xs font-semibold text-slate-600 space-y-1">
          <span>Confirm your password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
          />
        </label>
      )}

      {error && (
        <p className="mt-3 text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
          {error}
        </p>
      )}
    </Modal>
  );
}
