'use client';

import React, { useState } from 'react';
import {
  ExternalLink,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  Trash2,
  Figma as FigmaIcon,
  Layers,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { FigmaFile } from '@klyro/types';

interface FigmaEmbedProps {
  file: {
    id: string;
    name: string;
    url: string;
    embedUrl: string;
    nodeId?: string;
  };
  onUnlink?: () => void;
  compact?: boolean;
}

export function FigmaEmbed({ file, onUnlink, compact = false }: FigmaEmbedProps) {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(!compact);
  const [fullscreen, setFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);

  const copyUrl = () => {
    navigator.clipboard.writeText(file.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:border-line-strong dark:border-line dark:bg-surface-raised">
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-line bg-slate-50/80 px-4 py-2.5 dark:border-line dark:bg-surface-sunken">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
              <svg className="h-4 w-4" viewBox="0 0 38 57" fill="currentColor">
                <path fill="#F24E1E" d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z"/>
                <path fill="#A259FF" d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z"/>
                <path fill="#0ACF83" d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z"/>
                <path fill="#FF7262" d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z"/>
                <path fill="#1ABCFE" d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z"/>
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-[13px] font-bold text-ink-primary">
                  {file.name}
                </span>
                {file.nodeId && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700 border border-purple-200/80 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800">
                    <Layers className="h-2.5 w-2.5" />
                    <span>Frame: {file.nodeId}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={copyUrl}
              title="Copy Figma URL"
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-slate-200/60 hover:text-ink-primary dark:hover:bg-surface-hover"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            </button>

            <a
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open in Figma"
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-slate-200/60 hover:text-ink-primary dark:hover:bg-surface-hover"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={() => setFullscreen(true)}
              title="Expand view"
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-slate-200/60 hover:text-ink-primary dark:hover:bg-surface-hover"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            {compact && (
              <button
                type="button"
                onClick={() => setExpanded(!expanded)}
                title={expanded ? 'Collapse preview' : 'Expand preview'}
                className="rounded-lg p-1.5 text-ink-muted transition hover:bg-slate-200/60 hover:text-ink-primary dark:hover:bg-surface-hover"
              >
                {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            )}

            {onUnlink && (
              <button
                type="button"
                onClick={onUnlink}
                title="Detach design"
                className="rounded-lg p-1.5 text-ink-muted transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Live Interactive Iframe Embed (§9) */}
        {expanded && (
          <div className="relative aspect-[16/10] w-full bg-slate-900">
            {loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900 text-slate-300">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-purple-400 border-t-transparent" />
                <span className="text-[11px] font-medium text-slate-400">Loading Figma canvas…</span>
              </div>
            )}
            <iframe
              src={file.embedUrl}
              title={file.name}
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-popups"
              onLoad={() => setLoading(false)}
              className="h-full w-full border-0"
            />
          </div>
        )}
      </div>

      {/* Fullscreen Overlay Modal */}
      {fullscreen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 p-4 sm:p-6">
          <div className="flex items-center justify-between pb-3 text-white">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[14px]">{file.name}</span>
              {file.nodeId && (
                <span className="rounded bg-purple-900 px-2 py-0.5 text-[11px] font-semibold text-purple-200">
                  Frame: {file.nodeId}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <a
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-purple-700"
              >
                <span>Open in Figma</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                className="rounded-lg bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="relative flex-1 overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
            <iframe
              src={file.embedUrl}
              title={file.name}
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-popups"
              className="h-full w-full border-0"
            />
          </div>
        </div>
      )}
    </>
  );
}
