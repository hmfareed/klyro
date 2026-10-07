'use client';

import React, { useState, useEffect } from 'react';
import {
  Share2,
  Copy,
  Check,
  ExternalLink,
  Shield,
  Eye,
  Trash2,
  X,
  Globe,
  Loader2,
} from 'lucide-react';

interface RoadmapShareModalProps {
  roadmapId: string;
  roadmapName: string;
  isOpen: boolean;
  onClose: () => void;
}

export function RoadmapShareModal({
  roadmapId,
  roadmapName,
  isOpen,
  onClose,
}: RoadmapShareModalProps) {
  const [shareEnabled, setShareEnabled] = useState(false);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch current roadmap share status
  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);

    fetch(`/api/v1/roadmaps/${roadmapId}`)
      .then((res) => res.json())
      .then((json) => {
        const rm = json.data;
        if (rm) {
          setShareEnabled(Boolean(rm.shareEnabled));
          setShareToken(rm.shareToken || null);
        }
      })
      .catch(() => setError('Failed to load sharing settings.'))
      .finally(() => setLoading(false));
  }, [isOpen, roadmapId]);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = shareToken ? `${origin}/shared/roadmaps/${shareToken}` : '';

  const handleToggleShare = async () => {
    setActionLoading(true);
    setError(null);
    try {
      if (!shareEnabled) {
        // Enable share
        const res = await fetch(`/api/v1/roadmaps/${roadmapId}/share`, { method: 'POST' });
        const json = await res.json();
        if (res.ok && json.data) {
          setShareEnabled(true);
          setShareToken(json.data.shareToken);
        } else {
          setError(json.error || 'Failed to enable sharing');
        }
      } else {
        // Revoke share
        const res = await fetch(`/api/v1/roadmaps/${roadmapId}/share`, { method: 'DELETE' });
        const json = await res.json();
        if (res.ok) {
          setShareEnabled(false);
          setShareToken(null);
        } else {
          setError(json.error || 'Failed to revoke sharing');
        }
      }
    } catch {
      setError('Network error occurred.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy this link:', shareUrl);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-6 overflow-hidden relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
            <Share2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Share Roadmap
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-sm">
              {roadmapName}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
            <span className="text-xs">Loading share settings...</span>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Toggle switch */}
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-zinc-800/60 rounded-xl border border-slate-100 dark:border-zinc-700/60">
              <div className="flex items-center gap-3">
                <Globe className={`w-5 h-5 ${shareEnabled ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`} />
                <div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Public Link Sharing
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {shareEnabled
                      ? 'Anyone with the link can view this roadmap in real time'
                      : 'Only workspace members can view this roadmap'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={actionLoading}
                onClick={handleToggleShare}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  shareEnabled ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-zinc-700'
                }`}
                role="switch"
                aria-checked={shareEnabled}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    shareEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Public Link Box */}
            {shareEnabled && shareUrl && (
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                  Public Share URL
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-700 dark:text-slate-200 select-all focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shrink-0 shadow-sm"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-200" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Actions row */}
                <div className="flex items-center justify-between pt-1">
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Open public view in new tab</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleToggleShare}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400 transition"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Revoke link</span>
                  </button>
                </div>
              </div>
            )}

            {/* Permissions & Security Badge */}
            <div className="p-3 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 rounded-xl flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                Public viewers have <strong>read-only access</strong>. They cannot edit items, move canvas nodes, or modify project tasks.
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
