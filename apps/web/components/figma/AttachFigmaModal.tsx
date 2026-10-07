'use client';

import React, { useState } from 'react';
import { X, Layers, Loader2, Link2, Sparkles } from 'lucide-react';

interface AttachFigmaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAttach: (url: string, name?: string) => Promise<void>;
  title?: string;
}

export function AttachFigmaModal({
  isOpen,
  onClose,
  onAttach,
  title = 'Attach Figma Design',
}: AttachFigmaModalProps) {
  const [url, setUrl] = useState('');
  const [customName, setCustomName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    if (!url.includes('figma.com/')) {
      setError('Please enter a valid Figma file or frame URL (figma.com/...)');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await onAttach(url.trim(), customName.trim() || undefined);
      setUrl('');
      setCustomName('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to attach Figma design');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl dark:border-line dark:bg-surface-raised">
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
              <svg className="h-3.5 w-3.5" viewBox="0 0 38 57" fill="currentColor">
                <path fill="#F24E1E" d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z"/>
                <path fill="#A259FF" d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z"/>
                <path fill="#0ACF83" d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z"/>
                <path fill="#FF7262" d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z"/>
                <path fill="#1ABCFE" d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z"/>
              </svg>
            </div>
            <h3 className="text-[15px] font-bold text-ink-primary">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-ink-muted hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[12px] text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[12px] font-semibold text-ink-primary">
              Figma URL <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1">
              <Link2 className="absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
              <input
                type="url"
                required
                autoFocus
                placeholder="https://www.figma.com/design/.../file-name?node-id=..."
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setError(null);
                }}
                className="w-full rounded-xl border border-line bg-background-soft py-2 pl-9 pr-3 text-[13px] text-ink-primary focus:border-primary focus:outline-none dark:bg-surface-sunken"
              />
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              Paste any Figma file, prototype, or frame URL.
            </p>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-ink-primary">
              Custom Label (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Mobile Checkout Flow V2"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line bg-background-soft px-3 py-2 text-[13px] text-ink-primary focus:border-primary focus:outline-none dark:bg-surface-sunken"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-[12px] font-semibold text-ink-secondary hover:text-ink-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !url.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-[12px] font-semibold text-white shadow-sm hover:bg-primary-hover disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Attach Design</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
