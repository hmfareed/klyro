'use client';

import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

/**
 * Revamp §9 / §27 — confirmation is reserved for destructive or consequential
 * actions. `confirmPhrase` is optional; when set the user must type it exactly.
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = 'Confirm',
  confirmPhrase,
  dismissible = true,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel?: string;
  confirmPhrase?: string;
  /** Set false while a destructive action is in flight. */
  dismissible?: boolean;
  onCancel: () => void;
  onConfirm: (confirmation: string) => Promise<void> | void;
}) {
  const [phrase, setPhrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const phraseOk = !confirmPhrase || phrase.trim().toUpperCase() === confirmPhrase.toUpperCase();
  const canConfirm = phraseOk && !busy;

  async function run() {
    setBusy(true);
    setError('');
    try {
      await onConfirm(phrase);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      width="max-w-md"
      dismissible={dismissible}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={run}
            disabled={!canConfirm}
            loading={busy}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="text-[13px] leading-relaxed text-ink-secondary">{body}</div>

        {confirmPhrase ? (
          <Field
            label={
              <>
                Type <code className="text-primary">{confirmPhrase}</code> to confirm
              </>
            }
          >
            {(id) => (
              <Input
                id={id}
                value={phrase}
                autoComplete="off"
                onChange={(e) => setPhrase(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canConfirm) void run();
                }}
              />
            )}
          </Field>
        ) : null}

        {error ? (
          <p className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-medium text-danger dark:border-red-900 dark:bg-red-950/40">
            <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}

function Field({
  label,
  children,
}: {
  label: React.ReactNode;
  children: (id: string) => React.ReactNode;
}) {
  const id = React.useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-ink-secondary">
        {label}
      </label>
      {children(id)}
    </div>
  );
}
