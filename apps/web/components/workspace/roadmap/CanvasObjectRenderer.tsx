'use client';

import React, { useState, useCallback } from 'react';
import { ShieldAlert, ArrowRight, ExternalLink, MessageSquare } from 'lucide-react';
import type { CanvasObject, CanvasStyle, ShapeKind, CanvasEngineAPI } from './useCanvasEngine';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface CanvasObjectRendererProps {
  obj: CanvasObject;
  isSelected: boolean;
  zoom: number;
  onMouseDown: (e: React.MouseEvent, obj: CanvasObject) => void;
  onDoubleClick: (e: React.MouseEvent, obj: CanvasObject) => void;
  onContextMenu: (e: React.MouseEvent, obj: CanvasObject) => void;
  onConnectionPointMouseDown?: (e: React.MouseEvent, obj: CanvasObject, anchor: 'top' | 'right' | 'bottom' | 'left') => void;
  onResizeStart?: (e: React.MouseEvent, obj: CanvasObject, handleIndex: number) => void;
  showConnectionPoints?: boolean;
  onOpenTask?: (taskId: string, initialTab?: string) => void;
}

// ---------------------------------------------------------------------------
// SVG helpers
// ---------------------------------------------------------------------------

function starPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number = 5,
): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`);
  }
  return pts.join(' ');
}

function hexPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (i * Math.PI) / 3 - Math.PI / 6;
    return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
  }).join(' ');
}

// ---------------------------------------------------------------------------
// Colour / style utilities
// ---------------------------------------------------------------------------

const DEFAULT_FILL   = '#e2e8f0';
const DEFAULT_STROKE = '#94a3b8';

function resolveStyle(style: CanvasStyle | undefined) {
  return {
    fill:        style?.fill        ?? DEFAULT_FILL,
    stroke:      style?.stroke      ?? DEFAULT_STROKE,
    strokeWidth: style?.strokeWidth ?? 1,
    borderRadius: style?.borderRadius ?? 0,
    opacity:     style?.opacity     ?? 1,
    fontSize:    style?.fontSize    ?? 14,
    fontWeight:  style?.fontWeight  ?? 400,
    textAlign:   (style?.textAlign  ?? 'center') as React.CSSProperties['textAlign'],
    textColor:   style?.textColor   ?? '#1e293b',
  };
}

export const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  done: { label: 'Done', color: '#16a34a', bg: '#dcfce7' },
  in_progress: { label: 'In Progress', color: '#2563EB', bg: '#dbeafe' },
  planned: { label: 'Planned', color: '#7c3aed', bg: '#ede9fe' },
  review: { label: 'Review', color: '#ea580c', bg: '#ffedd5' },
  blocked: { label: 'Blocked', color: '#dc2626', bg: '#fee2e2' },
  not_started: { label: 'Not Started', color: '#64748b', bg: '#f1f5f9' },
};

function statusColor(status: string | undefined): string {
  if (!status) return '#94a3b8';
  const key = status.toLowerCase().replace(/[\s-]+/g, '_');
  return STATUS_META[key]?.color ?? '#94a3b8';
}

function statusBg(status: string | undefined): string {
  if (!status) return '#f1f5f9';
  const key = status.toLowerCase().replace(/[\s-]+/g, '_');
  return STATUS_META[key]?.bg ?? '#f1f5f9';
}

export function formatDateLabel(v: unknown): string {
  if (!v) return '';
  try {
    const d = v instanceof Date ? v : new Date(String(v));
    if (Number.isNaN(d.getTime())) return String(v);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return String(v);
  }
}

function priorityBadgeStyle(priority: string | undefined): React.CSSProperties {
  switch (priority) {
    case 'critical':
      return { background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' };
    case 'high':
      return { background: '#fff7ed', color: '#ea580c', border: '1px solid #fed7aa' };
    case 'medium':
      return { background: '#fefce8', color: '#ca8a04', border: '1px solid #fde68a' };
    case 'low':
      return { background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0' };
    default:
      return { background: '#f8fafc', color: '#64748b', border: '1px solid #e2e8f0' };
  }
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

// ---------------------------------------------------------------------------
// Sub-renderers
// ---------------------------------------------------------------------------

// ── Shape ──────────────────────────────────────────────────────────────────

interface ShapeRendererProps {
  obj: CanvasObject;
}

function ShapeRenderer({ obj }: ShapeRendererProps) {
  const s = resolveStyle(obj.style);
  const kind = obj.shapeKind as ShapeKind | undefined;

  const textOverlay = (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: s.textAlign === 'left' ? 'flex-start' : s.textAlign === 'right' ? 'flex-end' : 'center',
        padding: '4px 8px',
        fontSize: s.fontSize,
        fontWeight: s.fontWeight,
        color: s.textColor,
        textAlign: s.textAlign,
        pointerEvents: 'none',
        userSelect: 'none',
        wordBreak: 'break-word',
        overflow: 'hidden',
      }}
    >
      {obj.text}
    </div>
  );

  // ── rectangle ─────────────────────────────────────────────────────────────
  if (!kind || kind === 'rectangle') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: s.fill,
          border: `${s.strokeWidth}px solid ${s.stroke}`,
          borderRadius: s.borderRadius,
          opacity: s.opacity,
          position: 'relative',
          boxSizing: 'border-box',
        }}
      >
        {textOverlay}
      </div>
    );
  }

  // ── rounded-rectangle ─────────────────────────────────────────────────────
  if (kind === 'rounded-rectangle') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: s.fill,
          border: `${s.strokeWidth}px solid ${s.stroke}`,
          borderRadius: s.borderRadius > 0 ? s.borderRadius : 12,
          opacity: s.opacity,
          position: 'relative',
          boxSizing: 'border-box',
        }}
      >
        {textOverlay}
      </div>
    );
  }

  // ── circle ────────────────────────────────────────────────────────────────
  if (kind === 'circle') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: s.fill,
          border: `${s.strokeWidth}px solid ${s.stroke}`,
          borderRadius: '50%',
          opacity: s.opacity,
          position: 'relative',
          boxSizing: 'border-box',
        }}
      >
        {textOverlay}
      </div>
    );
  }

  // ── ellipse ───────────────────────────────────────────────────────────────
  if (kind === 'ellipse') {
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity: s.opacity }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${obj.width} ${obj.height}`} preserveAspectRatio="none">
          <ellipse
            cx={obj.width / 2}
            cy={obj.height / 2}
            rx={obj.width / 2 - s.strokeWidth}
            ry={obj.height / 2 - s.strokeWidth}
            fill={s.fill}
            stroke={s.stroke}
            strokeWidth={s.strokeWidth}
          />
        </svg>
        {textOverlay}
      </div>
    );
  }

  // ── triangle ──────────────────────────────────────────────────────────────
  if (kind === 'triangle') {
    const sw = s.strokeWidth;
    const w = obj.width;
    const h = obj.height;
    const pts = `${w / 2},${sw} ${w - sw},${h - sw} ${sw},${h - sw}`;
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity: s.opacity }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
          <polygon points={pts} fill={s.fill} stroke={s.stroke} strokeWidth={sw} strokeLinejoin="round" />
        </svg>
        {textOverlay}
      </div>
    );
  }

  // ── diamond ───────────────────────────────────────────────────────────────
  if (kind === 'diamond') {
    const sw = s.strokeWidth;
    const w = obj.width;
    const h = obj.height;
    const pts = `${w / 2},${sw} ${w - sw},${h / 2} ${w / 2},${h - sw} ${sw},${h / 2}`;
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity: s.opacity }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
          <polygon points={pts} fill={s.fill} stroke={s.stroke} strokeWidth={sw} strokeLinejoin="round" />
        </svg>
        {textOverlay}
      </div>
    );
  }

  // ── hexagon ───────────────────────────────────────────────────────────────
  if (kind === 'hexagon') {
    const w = obj.width;
    const h = obj.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(cx, cy) - s.strokeWidth;
    const pts = hexPoints(cx, cy, r);
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity: s.opacity }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`}>
          <polygon points={pts} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} strokeLinejoin="round" />
        </svg>
        {textOverlay}
      </div>
    );
  }

  // ── star ──────────────────────────────────────────────────────────────────
  if (kind === 'star') {
    const w = obj.width;
    const h = obj.height;
    const cx = w / 2;
    const cy = h / 2;
    const outerR = Math.min(cx, cy) - s.strokeWidth;
    const innerR = outerR * 0.4;
    const pts = starPoints(cx, cy, outerR, innerR);
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity: s.opacity }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`}>
          <polygon points={pts} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        {textOverlay}
      </div>
    );
  }

  // ── flowchart: process (rectangle) ────────────────────────────────────────
  if (kind === 'process') {
    return (
      <div style={{ width: '100%', height: '100%', background: s.fill, border: `${s.strokeWidth}px solid ${s.stroke}`, borderRadius: 4, opacity: s.opacity, position: 'relative', boxSizing: 'border-box' }}>
        {textOverlay}
      </div>
    );
  }

  // ── flowchart: decision (diamond) ─────────────────────────────────────────
  if (kind === 'decision') {
    const sw = s.strokeWidth;
    const w = obj.width;
    const h = obj.height;
    const pts = `${w / 2},${sw} ${w - sw},${h / 2} ${w / 2},${h - sw} ${sw},${h / 2}`;
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity: s.opacity }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
          <polygon points={pts} fill={s.fill} stroke={s.stroke} strokeWidth={sw} strokeLinejoin="round" />
        </svg>
        {textOverlay}
      </div>
    );
  }

  // ── flowchart: data (parallelogram) ───────────────────────────────────────
  if (kind === 'data') {
    const w = obj.width;
    const h = obj.height;
    const skew = Math.min(w * 0.2, 24);
    const pts = `${skew},0 ${w},0 ${w - skew},${h} 0,${h}`;
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity: s.opacity }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
          <polygon points={pts} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} strokeLinejoin="round" />
        </svg>
        {textOverlay}
      </div>
    );
  }

  // ── flowchart: document (rect + wavy bottom) ──────────────────────────────
  if (kind === 'document') {
    const w = obj.width;
    const h = obj.height;
    const wave = Math.min(12, h * 0.15);
    const d = `M 0 0 H ${w} V ${h - wave} Q ${w * 0.75} ${h} ${w * 0.5} ${h - wave} Q ${w * 0.25} ${h - wave * 2} 0 ${h - wave} Z`;
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity: s.opacity }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
          <path d={d} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} strokeLinejoin="round" />
        </svg>
        {textOverlay}
      </div>
    );
  }

  // ── flowchart: database (cylinder) ────────────────────────────────────────
  if (kind === 'database') {
    const w = obj.width;
    const h = obj.height;
    const ry = Math.min(14, h * 0.12);
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity: s.opacity }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
          <path d={`M 0 ${ry} A ${w / 2} ${ry} 0 0 0 ${w} ${ry} L ${w} ${h - ry} A ${w / 2} ${ry} 0 0 1 0 ${h - ry} Z`} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
          <ellipse cx={w / 2} cy={ry} rx={w / 2 - s.strokeWidth / 2} ry={ry} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
        </svg>
        {textOverlay}
      </div>
    );
  }

  // ── flowchart: terminator / start-end (pill) ──────────────────────────────
  if (kind === 'terminator') {
    return (
      <div style={{ width: '100%', height: '100%', background: s.fill, border: `${s.strokeWidth}px solid ${s.stroke}`, borderRadius: 999, opacity: s.opacity, position: 'relative', boxSizing: 'border-box' }}>
        {textOverlay}
      </div>
    );
  }

  // ── fallback ──────────────────────────────────────────────────────────────
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: s.fill,
        border: `${s.strokeWidth}px solid ${s.stroke}`,
        borderRadius: s.borderRadius,
        opacity: s.opacity,
        position: 'relative',
        boxSizing: 'border-box',
      }}
    >
      {textOverlay}
    </div>
  );
}

// ── Text ───────────────────────────────────────────────────────────────────

function TextRenderer({ obj }: { obj: CanvasObject }) {
  const s = resolveStyle(obj.style);
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent:
          s.textAlign === 'left'
            ? 'flex-start'
            : s.textAlign === 'right'
            ? 'flex-end'
            : 'center',
        fontSize: s.fontSize,
        fontWeight: s.fontWeight,
        color: s.textColor,
        textAlign: s.textAlign,
        padding: '4px',
        pointerEvents: 'none',
        userSelect: 'none',
        wordBreak: 'break-word',
        overflow: 'hidden',
        background: 'transparent',
      }}
    >
      {obj.text || <span style={{ opacity: 0.35 }}>Double-click to edit</span>}
    </div>
  );
}

// ── Sticky Note ────────────────────────────────────────────────────────────

function StickyNoteRenderer({ obj }: { obj: CanvasObject }) {
  const accentColor = obj.style?.fill ?? '#fbbf24'; // amber-400 default strip
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#fef9c3',
        border: '1px solid #fde68a',
        borderRadius: 8,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        boxShadow: '0 2px 8px 0 rgba(0,0,0,0.07)',
      }}
    >
      {/* Coloured top strip */}
      <div style={{ height: 6, background: accentColor, flexShrink: 0 }} />

      {/* Content */}
      <div style={{ padding: '6px 8px 8px', flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span
          style={{
            fontSize: 8,
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#92400e',
            userSelect: 'none',
            lineHeight: 1,
          }}
        >
          NOTE
        </span>
        <div
          style={{
            fontSize: 12,
            color: '#78350f',
            lineHeight: 1.4,
            wordBreak: 'break-word',
            overflow: 'hidden',
            flex: 1,
            userSelect: 'none',
          }}
        >
          {obj.text || <span style={{ opacity: 0.45 }}>Your note here…</span>}
        </div>
      </div>
    </div>
  );
}

// ── Frame ──────────────────────────────────────────────────────────────────

function FrameRenderer({ obj }: { obj: CanvasObject }) {
  return (
    <>
      {/* Label rendered above the box (outside) */}
      <div
        style={{
          position: 'absolute',
          top: -22,
          left: 0,
          fontSize: 12,
          fontWeight: 700,
          color: '#64748b',
          userSelect: 'none',
          whiteSpace: 'nowrap',
          letterSpacing: '0.01em',
        }}
      >
        {obj.text || 'Frame'}
      </div>

      {/* Box */}
      <div
        style={{
          width: '100%',
          height: '100%',
          border: '2px dashed #cbd5e1',
          borderRadius: 8,
          background: 'rgba(241,245,249,0.6)',
          boxSizing: 'border-box',
        }}
      />
    </>
  );
}

// ── Task (enterprise: display modes, themes, show toggles, live dependencies) ──

type TaskShow = { key?: boolean; status?: boolean; assignee?: boolean; dates?: boolean; progress?: boolean; priority?: boolean };

function TaskRenderer({ obj, onOpenTask }: { obj: CanvasObject; onOpenTask?: (taskId: string, initialTab?: string) => void }) {
  const live = obj.liveData as Record<string, unknown> | undefined;
  const displayMode = (live?.displayMode as string | undefined) ?? 'detailed';
  const theme = (live?.theme as string | undefined) ?? 'blue';
  const show = (live?.show as TaskShow | undefined) ?? { key: true, status: true, assignee: true, dates: true, progress: true, priority: true };

  const THEMES: Record<string, string> = {
    blue: '#2563EB', purple: '#7c3aed', green: '#16a34a', orange: '#ea580c',
    pink: '#db2777', neutral: '#64748b',
  };
  const accentColor = obj.style?.accentColor ?? THEMES[theme] ?? obj.style?.fill ?? '#2563EB';

  const taskKey = (live?.key as string | undefined) ?? (live?.taskKey as string | undefined) ?? '';
  const status = (live?.status as string | undefined) ?? 'planned';
  const priority = (live?.priority as string | undefined) ?? undefined;
  const dueDate = (live?.dueDate as string | undefined) ?? (live?.end as string | undefined) ?? undefined;
  const startDate = (live?.startDate as string | undefined) ?? (live?.start as string | undefined) ?? undefined;
  const assignee = (live?.assignee as string | undefined) ?? (live?.assigneeName as string | undefined) ?? undefined;
  const avatarUrl = live?.avatarUrl as string | undefined;
  const progress = typeof live?.progress === 'number' ? (live.progress as number) : 0;

  // Blocker & dependency live state
  const rawBlockedBy = (live?.blockedBy as any[]) ?? [];
  const rawBlocks = (live?.blocks as any[]) ?? [];
  const isBlocked = Boolean(
    live?.isBlocked ||
    (rawBlockedBy.length > 0 && status !== 'done' && status !== 'canceled') ||
    status === 'blocked'
  );
  const unresolvedBlockersCount = typeof live?.unresolvedBlockersCount === 'number'
    ? (live.unresolvedBlockersCount as number)
    : rawBlockedBy.length;
  const blocksCount = typeof live?.blocksCount === 'number'
    ? (live.blocksCount as number)
    : rawBlocks.length;

  // Live comments count
  const commentsCount = typeof live?.commentsCount === 'number'
    ? (live.commentsCount as number)
    : Array.isArray(live?.comments)
    ? (live.comments as any[]).length
    : 0;

  const cardBg = obj.style?.fill && obj.style.fill !== '#6366f1' ? obj.style.fill : '#ffffff';
  const shadow = obj.style?.shadow === 'none' ? 'none' : obj.style?.shadow === 'medium' ? '0 4px 12px rgba(0,0,0,0.12)' : '0 1px 4px rgba(0,0,0,0.06)';

  // Left accent strip turns warning rose/red when the task is blocked!
  const stripColor = isBlocked ? '#ef4444' : accentColor;
  const borderColor = isBlocked ? '#fca5a5' : (obj.style?.stroke ?? '#e2e8f0');

  const shell = (children: React.ReactNode) => (
    <div style={{ width: '100%', height: '100%', background: cardBg, borderRadius: obj.style?.borderRadius ?? 12, border: `1px solid ${borderColor}`, boxShadow: shadow, display: 'flex', overflow: 'hidden', boxSizing: 'border-box' }}>
      <div style={{ width: 4, flexShrink: 0, background: stripColor }} />
      <div style={{ flex: 1, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 4, overflow: 'hidden', minWidth: 0 }}>
        {children}
      </div>
    </div>
  );

  const titleEl = (
    <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', lineHeight: 1.35, wordBreak: 'break-word', userSelect: 'none', overflow: 'hidden' }}>
      {obj.text || 'Untitled task'}
    </div>
  );

  const taskKeyEl = show.key && taskKey ? (
    <span
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        const tid = (obj.linkedTaskId || (live?.taskId as string) || (live?.id as string) || (obj.type === 'task' ? obj.id : undefined)) as string | undefined;
        if (tid && onOpenTask) onOpenTask(tid);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          const tid = (obj.linkedTaskId || (live?.taskId as string) || (live?.id as string) || (obj.type === 'task' ? obj.id : undefined)) as string | undefined;
          if (tid && onOpenTask) onOpenTask(tid);
        }
      }}
      title="Click to open task details"
      style={{
        fontSize: 10,
        fontWeight: 700,
        color: '#64748b',
        letterSpacing: '0.05em',
        userSelect: 'none',
        lineHeight: 1,
        cursor: onOpenTask ? 'pointer' : 'default',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
      }}
    >
      <span>{taskKey}</span>
      {onOpenTask && <ExternalLink size={9} style={{ opacity: 0.6 }} />}
    </span>
  ) : null;

  const blockerBadge = isBlocked ? (
    <span
      role="button"
      tabIndex={0}
      title={`Blocked by ${unresolvedBlockersCount > 0 ? `${unresolvedBlockersCount} task(s)` : 'unresolved task'}. Click to view details.`}
      onClick={(e) => {
        e.stopPropagation();
        const tid = (obj.linkedTaskId || (live?.taskId as string) || (live?.id as string) || (obj.type === 'task' ? obj.id : undefined)) as string | undefined;
        if (tid && onOpenTask) onOpenTask(tid);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          const tid = (obj.linkedTaskId || (live?.taskId as string) || (live?.id as string) || (obj.type === 'task' ? obj.id : undefined)) as string | undefined;
          if (tid && onOpenTask) onOpenTask(tid);
        }
      }}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
        fontSize: 9,
        fontWeight: 700,
        color: '#b91c1c',
        background: '#fef2f2',
        border: '1px solid #fecaca',
        borderRadius: 6,
        padding: '1px 5px',
        cursor: onOpenTask ? 'pointer' : 'default',
        userSelect: 'none',
        lineHeight: 1.2,
      }}
    >
      <ShieldAlert size={10} color="#dc2626" />
      {unresolvedBlockersCount > 1 ? `Blocked (${unresolvedBlockersCount})` : 'Blocked'}
    </span>
  ) : null;

  const blocksBadge = blocksCount > 0 ? (
    <span
      role="button"
      tabIndex={0}
      title={`Blocks ${blocksCount} other task(s). Click to view details.`}
      onClick={(e) => {
        e.stopPropagation();
        const tid = (obj.linkedTaskId || (live?.taskId as string) || (live?.id as string) || (obj.type === 'task' ? obj.id : undefined)) as string | undefined;
        if (tid && onOpenTask) onOpenTask(tid);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          const tid = (obj.linkedTaskId || (live?.taskId as string) || (live?.id as string) || (obj.type === 'task' ? obj.id : undefined)) as string | undefined;
          if (tid && onOpenTask) onOpenTask(tid);
        }
      }}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
        fontSize: 9,
        fontWeight: 600,
        color: '#c2410c',
        background: '#fff7ed',
        border: '1px solid #fed7aa',
        borderRadius: 6,
        padding: '1px 5px',
        cursor: onOpenTask ? 'pointer' : 'default',
        userSelect: 'none',
        lineHeight: 1.2,
      }}
    >
      <ArrowRight size={9} color="#ea580c" />
      Blocks {blocksCount}
    </span>
  ) : null;

  const commentBadge = commentsCount > 0 ? (
    <span
      role="button"
      tabIndex={0}
      title={`${commentsCount} comment${commentsCount > 1 ? 's' : ''}. Click to open comments.`}
      onClick={(e) => {
        e.stopPropagation();
        const tid = (obj.linkedTaskId || (live?.taskId as string) || (live?.id as string) || (obj.type === 'task' ? obj.id : undefined)) as string | undefined;
        if (tid && onOpenTask) onOpenTask(tid, 'comments');
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          const tid = (obj.linkedTaskId || (live?.taskId as string) || (live?.id as string) || (obj.type === 'task' ? obj.id : undefined)) as string | undefined;
          if (tid && onOpenTask) onOpenTask(tid, 'comments');
        }
      }}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
        fontSize: 9,
        fontWeight: 600,
        color: '#4f46e5',
        background: '#eef2ff',
        border: '1px solid #c7d2fe',
        borderRadius: 6,
        padding: '1px 5px',
        cursor: onOpenTask ? 'pointer' : 'default',
        userSelect: 'none',
        lineHeight: 1.2,
      }}
    >
      <MessageSquare size={9} color="#6366f1" />
      {commentsCount}
    </span>
  ) : null;

  const statusEl = show.status ? (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 600, color: statusColor(status), background: statusBg(status), borderRadius: 999, padding: '1px 7px', userSelect: 'none', textTransform: 'capitalize' }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: statusColor(status), display: 'inline-block' }} />
      {(STATUS_META[status?.toLowerCase().replace(/[\s-]+/g, '_')]?.label ?? status?.replace(/_/g, ' '))}
    </span>
  ) : null;

  const metaLine = (show.dates || show.assignee) ? (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2, minWidth: 0 }}>
      {show.assignee && assignee ? (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#64748b', userSelect: 'none', minWidth: 0 }}>
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={assignee} style={{ width: 14, height: 14, borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <span style={{ width: 14, height: 14, borderRadius: '50%', background: '#e2e8f0', color: '#475569', fontSize: 8, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              {getInitials(assignee)}
            </span>
          )}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{assignee}</span>
        </span>
      ) : null}
      {show.dates && (startDate || dueDate) ? (
        <span style={{ fontSize: 10, color: '#94a3b8', userSelect: 'none', whiteSpace: 'nowrap' }}>
          {[startDate ? formatDateLabel(startDate) : '', dueDate ? formatDateLabel(dueDate) : ''].filter(Boolean).join(' — ') || formatDateLabel(dueDate)}
        </span>
      ) : null}
    </div>
  ) : null;

  const progressEl = show.progress ? (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
      <div style={{ flex: 1, height: 5, background: '#f1f5f9', borderRadius: 999, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, progress))}%`, background: accentColor, borderRadius: 999 }} />
      </div>
      <span style={{ fontSize: 10, fontWeight: 700, color: '#475569' }}>{Math.round(progress)}%</span>
    </div>
  ) : null;

  if (!live || (!taskKey && !live?.taskId && displayMode !== 'minimal')) {
    return shell(
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: '#94a3b8', userSelect: 'none', textAlign: 'center' }}>
        Click to link task
      </div>
    );
  }

  if (displayMode === 'compact') {
    return shell(
      <>
        {titleEl}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          {statusEl}
          {commentBadge}
          {blockerBadge}
          {blocksBadge}
          {show.assignee && assignee ? <span style={{ fontSize: 10, color: '#64748b' }}>{assignee}</span> : null}
        </div>
      </>
    );
  }

  if (displayMode === 'minimal') {
    return shell(
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {obj.text || 'Task'}
        </span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {commentBadge}
          {blockerBadge}
        </div>
      </div>
    );
  }

  if (displayMode === 'progress') {
    return shell(
      <>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {titleEl}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            {commentBadge}
            {blockerBadge}
          </div>
        </div>
        <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{Math.round(progress)}%</div>
        {progressEl}
        {metaLine}
      </>
    );
  }

  // standard + detailed + timeline
  return shell(
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minWidth: 0 }}>
        {taskKeyEl}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {commentBadge}
          {blockerBadge}
        </div>
      </div>
      {titleEl}
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', marginTop: 2 }}>
        {statusEl}
        {!isBlocked && blocksBadge}
        {isBlocked && blocksBadge}
        {show.priority && priority ? (
          <span style={{ fontSize: 9, fontWeight: 600, padding: '1px 5px', borderRadius: 4, textTransform: 'capitalize', userSelect: 'none', ...priorityBadgeStyle(priority) }}>{priority}</span>
        ) : null}
      </div>
      {metaLine}
      {(displayMode === 'detailed' || displayMode === 'timeline') ? progressEl : null}
    </>
  );
}

// ── Milestone ──────────────────────────────────────────────────────────────

function MilestoneRenderer({ obj }: { obj: CanvasObject }) {
  const live = obj.liveData as Record<string, unknown> | undefined;
  const bgColor = obj.style?.fill ?? '#1e293b';
  const date    = (live?.date as string | undefined) ?? undefined;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: bgColor,
        borderRadius: 8,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        padding: '0 12px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
      }}
    >
      {/* Diamond icon */}
      <span style={{ fontSize: 14, color: '#f59e0b', flexShrink: 0, lineHeight: 1, userSelect: 'none' }}>◆</span>

      {/* Content */}
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
        <span
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: '#ffffff',
            userSelect: 'none',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {obj.text || 'Milestone'}
        </span>
        {date && (
          <span style={{ fontSize: 10, color: '#94a3b8', userSelect: 'none', whiteSpace: 'nowrap' }}>
            {date}
          </span>
        )}
      </div>
    </div>
  );
}

// ── Goal ───────────────────────────────────────────────────────────────────

function GoalRenderer({ obj }: { obj: CanvasObject }) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#eef2ff',
        border: '1.5px solid #a5b4fc',
        borderRadius: 10,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 12px',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      {/* Target icon */}
      <span style={{ fontSize: 18, flexShrink: 0, userSelect: 'none', color: '#6366f1', lineHeight: 1 }}>◎</span>

      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
        <span
          style={{
            fontSize: 8,
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#818cf8',
            userSelect: 'none',
            lineHeight: 1,
          }}
        >
          GOAL
        </span>
        <span
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: '#312e81',
            userSelect: 'none',
            wordBreak: 'break-word',
            lineHeight: 1.3,
          }}
        >
          {obj.text || 'Untitled goal'}
        </span>
      </div>
    </div>
  );
}

// ── Project ────────────────────────────────────────────────────────────────

function ProjectRenderer({ obj }: { obj: CanvasObject }) {
  const live = obj.liveData as Record<string, unknown> | undefined;
  const taskCount      = (live?.taskCount      as number | undefined) ?? 0;
  const milestoneCount = (live?.milestoneCount as number | undefined) ?? 0;
  const progress       = (live?.progress       as number | undefined) ?? 0;
  const accentColor    = obj.style?.fill ?? '#6366f1';
  const clampedPct     = Math.min(100, Math.max(0, progress));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 12,
        boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        boxSizing: 'border-box',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '10px 12px 6px',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: '#0f172a',
            userSelect: 'none',
            wordBreak: 'break-word',
            lineHeight: 1.3,
          }}
        >
          {obj.text || 'Project'}
        </div>

        {/* Stats */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: '#1e293b', lineHeight: 1, userSelect: 'none' }}>
              {taskCount}
            </span>
            <span style={{ fontSize: 9, color: '#94a3b8', userSelect: 'none', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Tasks
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: '#1e293b', lineHeight: 1, userSelect: 'none' }}>
              {milestoneCount}
            </span>
            <span style={{ fontSize: 9, color: '#94a3b8', userSelect: 'none', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Milestones
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: '#1e293b', lineHeight: 1, userSelect: 'none' }}>
              {clampedPct}%
            </span>
            <span style={{ fontSize: 9, color: '#94a3b8', userSelect: 'none', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Done
            </span>
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ height: 6, background: '#f1f5f9', flexShrink: 0 }}>
        <div
          style={{
            height: '100%',
            width: `${clampedPct}%`,
            background: accentColor,
            transition: 'width 0.3s ease',
          }}
        />
      </div>
    </div>
  );
}

// ── Date marker ────────────────────────────────────────────────────────────

function DateRenderer({ obj }: { obj: CanvasObject }) {
  const bgColor = obj.style?.fill ?? '#0f172a';
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: bgColor,
        borderRadius: 8,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '0 10px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        minWidth: 120,
        boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
      }}
    >
      {/* Sector icon */}
      <span style={{ fontSize: 14, color: '#60a5fa', flexShrink: 0, userSelect: 'none', lineHeight: 1 }}>◗</span>

      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
        {/* Date label */}
        {Boolean(obj.liveData && (obj.liveData as Record<string, unknown>).date) && (
          <span
            style={{
              fontSize: 9,
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: '#94a3b8',
              userSelect: 'none',
              lineHeight: 1,
              whiteSpace: 'nowrap',

            }}
          >
            {(obj.liveData as Record<string, unknown>).date as string}
          </span>
        )}
        {/* Event name */}
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: '#ffffff',
            userSelect: 'none',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {obj.text || 'Event'}
        </span>
      </div>
    </div>
  );
}

// ── Person ─────────────────────────────────────────────────────────────────

function PersonRenderer({ obj }: { obj: CanvasObject }) {
  const live     = obj.liveData as Record<string, unknown> | undefined;
  const avatarUrl = live?.avatarUrl as string | undefined;
  const role      = live?.role     as string | undefined;
  const name      = obj.text || 'Person';
  const initials  = getInitials(name);
  const accentBg  = obj.style?.fill ?? '#6366f1';

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        padding: 8,
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      {/* Avatar */}
      <div
        style={{
          width: Math.min(obj.width * 0.5, 52),
          height: Math.min(obj.width * 0.5, 52),
          borderRadius: '50%',
          overflow: 'hidden',
          background: accentBg,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: '2px solid #e2e8f0',
          boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
        }}
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl}
            alt={name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <span
            style={{
              fontSize: Math.min(obj.width * 0.18, 20),
              fontWeight: 700,
              color: '#ffffff',
              userSelect: 'none',
              lineHeight: 1,
            }}
          >
            {initials}
          </span>
        )}
      </div>

      {/* Name */}
      <div style={{ textAlign: 'center', minWidth: 0, overflow: 'hidden', maxWidth: '100%' }}>
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: '#1e293b',
            userSelect: 'none',
            wordBreak: 'break-word',
            lineHeight: 1.2,
          }}
        >
          {name}
        </div>
        {role && (
          <div
            style={{
              fontSize: 10,
              color: '#64748b',
              userSelect: 'none',
              marginTop: 2,
              wordBreak: 'break-word',
            }}
          >
            {role}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section / drawing / content renderers (Tools panel parity)
// ---------------------------------------------------------------------------

function SectionRenderer({ obj }: { obj: CanvasObject }) {
  return (
    <>
      <div style={{ position: 'absolute', top: -22, left: 0, fontSize: 12, fontWeight: 700, color: '#4f46e5', userSelect: 'none', whiteSpace: 'nowrap' }}>
        {obj.text || 'Section'}
      </div>
      <div style={{ width: '100%', height: '100%', border: '2px solid #a5b4fc', borderRadius: 10, background: 'rgba(238,242,255,0.5)', boxSizing: 'border-box' }} />
    </>
  );
}

function PenRenderer({ obj }: { obj: CanvasObject }) {
  const s = resolveStyle(obj.style);
  const pts = obj.points ?? [];
  if (pts.length < 2) {
    return <div style={{ width: '100%', height: '100%' }}>{obj.text ? <span style={{ fontSize: 12, color: s.textColor }}>{obj.text}</span> : null}</div>;
  }
  const minX = Math.min(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const rel = pts.map((p) => `${p.x - minX},${p.y - minY}`).join(' ');
  const w = Math.max(obj.width, 1);
  const h = Math.max(obj.height, 1);
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} style={{ overflow: 'visible' }}>
      <polyline points={rel} fill="none" stroke={s.stroke === '#94a3b8' ? '#1e293b' : s.stroke} strokeWidth={s.strokeWidth + 1} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LineRenderer({ obj }: { obj: CanvasObject }) {
  const s = resolveStyle(obj.style);
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${obj.width} ${obj.height}`} preserveAspectRatio="none" style={{ overflow: 'visible' }}>
      <line x1={0} y1={obj.height / 2} x2={obj.width} y2={obj.height / 2} stroke={s.stroke} strokeWidth={s.strokeWidth + 1} strokeLinecap="round" />
    </svg>
  );
}

function ArrowRenderer({ obj }: { obj: CanvasObject }) {
  const s = resolveStyle(obj.style);
  const w = Math.max(obj.width, 1);
  const h = Math.max(obj.height, 1);
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ overflow: 'visible' }}>
      <defs>
        <marker id={`arr-${obj.id}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <polygon points="0 0, 8 4, 0 8" fill={s.stroke} />
        </marker>
      </defs>
      <line x1={0} y1={h / 2} x2={w - 4} y2={h / 2} stroke={s.stroke} strokeWidth={s.strokeWidth + 1} strokeLinecap="round" markerEnd={`url(#arr-${obj.id})`} />
    </svg>
  );
}

function ImageRenderer({ obj }: { obj: CanvasObject }) {
  const live = obj.liveData as Record<string, unknown> | undefined;
  const src = (live?.src as string | undefined) ?? '';
  return (
    <div style={{ width: '100%', height: '100%', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={obj.text || 'image'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: 11, userSelect: 'none', padding: 8 }}>
          <div style={{ fontSize: 20 }}>🖼</div>
          <div style={{ fontWeight: 600, marginTop: 4 }}>{obj.text || 'Image'}</div>
          <div style={{ opacity: 0.7 }}>Double-click to set URL</div>
        </div>
      )}
    </div>
  );
}

function LinkRenderer({ obj }: { obj: CanvasObject }) {
  const live = obj.liveData as Record<string, unknown> | undefined;
  const url = (live?.url as string | undefined) ?? '';
  return (
    <div style={{ width: '100%', height: '100%', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', boxSizing: 'border-box', overflow: 'hidden' }}>
      <span style={{ color: '#2563EB', fontSize: 14 }}>🔗</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: '#1d4ed8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{obj.text || 'Link'}</div>
        {url ? <div style={{ fontSize: 10, color: '#60a5fa', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{url}</div> : null}
      </div>
    </div>
  );
}

function FileRenderer({ obj }: { obj: CanvasObject }) {
  return (
    <div style={{ width: '100%', height: '100%', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', boxSizing: 'border-box', overflow: 'hidden' }}>
      <span style={{ color: '#64748b', fontSize: 16 }}>📄</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{obj.text || 'File'}</div>
        <div style={{ fontSize: 10, color: '#94a3b8' }}>Attachment</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Enterprise objects: header / phase / metric / progress / team / release
// ---------------------------------------------------------------------------

function HeaderRenderer({ obj }: { obj: CanvasObject }) {
  const live = obj.liveData as Record<string, unknown> | undefined;
  const description = (live?.description as string | undefined) ?? '';
  const icon = (live?.icon as string | undefined) ?? '🚀';
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4, padding: '8px 4px', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span style={{ fontSize: Math.min(28, obj.height * 0.3), lineHeight: 1 }}>{icon}</span>
        <div style={{ fontSize: obj.style?.fontSize ?? 22, fontWeight: 800, color: obj.style?.textColor ?? '#0f172a', letterSpacing: '-0.01em', lineHeight: 1.15, wordBreak: 'break-word', userSelect: 'none' }}>
          {obj.text || 'Roadmap title'}
        </div>
      </div>
      {description ? (
        <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.4, userSelect: 'none', wordBreak: 'break-word' }}>{description}</div>
      ) : null}
    </div>
  );
}

function PhaseRenderer({ obj }: { obj: CanvasObject }) {
  const live = obj.liveData as Record<string, unknown> | undefined;
  const start = (live?.start as string | undefined) ?? (live?.startDate as string | undefined);
  const end = (live?.end as string | undefined) ?? (live?.endDate as string | undefined);
  const order = live?.order as number | undefined;
  const color = obj.style?.fill ?? '#DBEAFE';
  return (
    <div style={{ width: '100%', height: '100%', background: color, border: `1px solid ${obj.style?.stroke ?? '#93C5FD'}`, borderRadius: obj.style?.borderRadius ?? 12, padding: '10px 12px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {typeof order === 'number' ? (
          <span style={{ fontSize: 10, fontWeight: 800, color: '#1d4ed8', background: 'rgba(255,255,255,0.7)', borderRadius: 999, padding: '1px 7px' }}>{order}</span>
        ) : null}
        <span style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', userSelect: 'none', wordBreak: 'break-word' }}>{obj.text || 'Phase'}</span>
      </div>
      {(start || end) ? (
        <span style={{ fontSize: 11, color: '#334155', userSelect: 'none' }}>{[start ? formatDateLabel(start) : '', end ? formatDateLabel(end) : ''].filter(Boolean).join(' – ')}</span>
      ) : null}
    </div>
  );
}

function MetricRenderer({ obj }: { obj: CanvasObject }) {
  const live = obj.liveData as Record<string, unknown> | undefined;
  const value = live?.value ?? live?.count ?? 0;
  const unit = (live?.unit as string | undefined) ?? '';
  const metric = (live?.metric as string | undefined) ?? 'Tasks';
  return (
    <div style={{ width: '100%', height: '100%', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 12px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 2, overflow: 'hidden' }}>
      <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#94a3b8', userSelect: 'none' }}>{obj.text || 'Key Metrics'}</span>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 26, fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{String(value)}</span>
        {unit ? <span style={{ fontSize: 11, color: '#64748b' }}>{unit}</span> : null}
      </div>
      <span style={{ fontSize: 11, color: '#64748b', textTransform: 'capitalize' }}>{String(metric).replace(/_/g, ' ')}</span>
    </div>
  );
}

function ProgressRenderer({ obj }: { obj: CanvasObject }) {
  const live = obj.liveData as Record<string, unknown> | undefined;
  const value = typeof live?.value === 'number' ? (live.value as number) : typeof live?.progress === 'number' ? (live.progress as number) : 0;
  const source = (live?.source as string | undefined) ?? 'manual';
  const accent = obj.style?.accentColor ?? '#2563EB';
  return (
    <div style={{ width: '100%', height: '100%', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 12px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{obj.text || 'Progress'}</span>
        <span style={{ fontSize: 10, color: '#94a3b8', textTransform: 'capitalize' }}>{source.replace(/_/g, ' ')}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1, height: 8, background: '#f1f5f9', borderRadius: 999, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, value))}%`, background: accent, borderRadius: 999 }} />
        </div>
        <span style={{ fontSize: 13, fontWeight: 800, color: '#0f172a' }}>{Math.round(value)}%</span>
      </div>
    </div>
  );
}

function TeamRenderer({ obj }: { obj: CanvasObject }) {
  const live = obj.liveData as Record<string, unknown> | undefined;
  const members = (live?.members as Array<{ name?: string; avatarUrl?: string }> | undefined) ?? [];
  const count = (live?.count as number | undefined) ?? members.length;
  const shown = members.slice(0, 4);
  return (
    <div style={{ width: '100%', height: '100%', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 12px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 6, overflow: 'hidden' }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>👥 {obj.text || 'Team'}</span>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        {shown.map((m, i) => (
          <span key={i} style={{ width: 24, height: 24, borderRadius: '50%', background: '#e2e8f0', border: '2px solid #fff', marginLeft: i === 0 ? 0 : -8, overflow: 'hidden', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: '#475569' }} title={m.name ?? ''}>
            {m.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.avatarUrl} alt={m.name ?? ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              getInitials(m.name ?? '?')
            )}
          </span>
        ))}
        {count > shown.length ? (
          <span style={{ fontSize: 10, fontWeight: 700, color: '#475569', marginLeft: 6 }}>+{count - shown.length}</span>
        ) : null}
      </div>
      <span style={{ fontSize: 10, color: '#94a3b8' }}>{count} member{count === 1 ? '' : 's'}</span>
    </div>
  );
}

function ReleaseRenderer({ obj }: { obj: CanvasObject }) {
  const live = obj.liveData as Record<string, unknown> | undefined;
  const version = (live?.version as string | undefined) ?? '';
  const date = (live?.date as string | undefined) ?? (live?.start as string | undefined);
  return (
    <div style={{ width: '100%', height: '100%', background: '#0f172a', borderRadius: 10, padding: '10px 12px', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
      <span style={{ fontSize: 16 }}>🚀</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{obj.text || 'Release'}{version ? ` ${version}` : ''}</div>
        {date ? <div style={{ fontSize: 10, color: '#94a3b8' }}>{formatDateLabel(date)}</div> : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Selection handles
// ---------------------------------------------------------------------------

interface SelectionHandlesProps {
  zoom: number;
  onResizeStart?: (e: React.MouseEvent, handleIndex: number) => void;
}

function SelectionHandles({ zoom, onResizeStart }: SelectionHandlesProps) {
  // Effective handle size in screen pixels is always 8px regardless of zoom
  const handlePx = 8 / zoom;
  const halfHandle = handlePx / 2;

  // 8 handle positions: [x%, y%]  (as fractions of width/height 0..1)
  const handles: Array<{ x: number; y: number; cursor: string }> = [
    { x: 0,   y: 0,   cursor: 'nwse-resize' }, // TL
    { x: 0.5, y: 0,   cursor: 'ns-resize'   }, // TC
    { x: 1,   y: 0,   cursor: 'nesw-resize' }, // TR
    { x: 1,   y: 0.5, cursor: 'ew-resize'   }, // RC
    { x: 1,   y: 1,   cursor: 'nwse-resize' }, // BR
    { x: 0.5, y: 1,   cursor: 'ns-resize'   }, // BC
    { x: 0,   y: 1,   cursor: 'nesw-resize' }, // BL
    { x: 0,   y: 0.5, cursor: 'ew-resize'   }, // LC
  ];

  return (
    <>
      {handles.map((h, i) => (
        <div
          key={i}
          data-resize-handle={i}
          style={{
            position: 'absolute',
            left: `calc(${h.x * 100}% - ${halfHandle}px)`,
            top:  `calc(${h.y * 100}% - ${halfHandle}px)`,
            width:  handlePx,
            height: handlePx,
            background: '#ffffff',
            border: `${1.5 / zoom}px solid #2563EB`,
            borderRadius: 1.5 / zoom,
            cursor: h.cursor,
            zIndex: 10,
            boxSizing: 'border-box',
            flexShrink: 0,
          }}
          // Start a resize drag — stop propagation so object-move doesn't kick in
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onResizeStart?.(e, i);
          }}
        />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Connection points
// ---------------------------------------------------------------------------

interface ConnectionPointsProps {
  obj: CanvasObject;
  zoom: number;
  onConnectionPointMouseDown?: (e: React.MouseEvent, obj: CanvasObject, anchor: 'top' | 'right' | 'bottom' | 'left') => void;
}

function ConnectionPoints({ obj, zoom, onConnectionPointMouseDown }: ConnectionPointsProps) {
  const dotPx   = 10 / zoom;
  const halfDot = dotPx / 2;
  const bw      = 1.5 / zoom;

  const anchors: Array<{ anchor: 'top' | 'right' | 'bottom' | 'left'; style: React.CSSProperties }> = [
    {
      anchor: 'top',
      style: { left: '50%', top: 0, transform: `translate(-50%, -${halfDot}px)` },
    },
    {
      anchor: 'right',
      style: { right: 0, top: '50%', transform: `translate(${halfDot}px, -50%)` },
    },
    {
      anchor: 'bottom',
      style: { left: '50%', bottom: 0, transform: `translate(-50%, ${halfDot}px)` },
    },
    {
      anchor: 'left',
      style: { left: 0, top: '50%', transform: `translate(-${halfDot}px, -50%)` },
    },
  ];

  return (
    <>
      {anchors.map(({ anchor, style }) => (
        <div
          key={anchor}
          data-connection-anchor={anchor}
          style={{
            position: 'absolute',
            width:  dotPx,
            height: dotPx,
            borderRadius: '50%',
            background: '#ffffff',
            border: `${bw}px solid #2563EB`,
            cursor: 'crosshair',
            zIndex: 20,
            boxSizing: 'border-box',
            ...style,
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onConnectionPointMouseDown?.(e, obj, anchor);
          }}
        />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Inner content dispatcher
// ---------------------------------------------------------------------------

function ObjectContent({ obj, onOpenTask }: { obj: CanvasObject; onOpenTask?: (taskId: string) => void }) {
  switch (obj.type) {
    case 'shape':
      return <ShapeRenderer obj={obj} />;
    case 'text':
      return <TextRenderer obj={obj} />;
    case 'sticky-note':
      return <StickyNoteRenderer obj={obj} />;
    case 'frame':
      return <FrameRenderer obj={obj} />;
    case 'section':
      return <SectionRenderer obj={obj} />;
    case 'pen':
      return <PenRenderer obj={obj} />;
    case 'line':
      return <LineRenderer obj={obj} />;
    case 'arrow':
      return <ArrowRenderer obj={obj} />;
    case 'image':
      return <ImageRenderer obj={obj} />;
    case 'link':
      return <LinkRenderer obj={obj} />;
    case 'file':
      return <FileRenderer obj={obj} />;
    case 'task':
      return <TaskRenderer obj={obj} onOpenTask={onOpenTask} />;
    case 'milestone':
      return <MilestoneRenderer obj={obj} />;
    case 'goal':
      return <GoalRenderer obj={obj} />;
    case 'project':
      return <ProjectRenderer obj={obj} />;
    case 'date':
      return <DateRenderer obj={obj} />;
    case 'person':
      return <PersonRenderer obj={obj} />;
    case 'header':
      return <HeaderRenderer obj={obj} />;
    case 'phase':
      return <PhaseRenderer obj={obj} />;
    case 'metric':
      return <MetricRenderer obj={obj} />;
    case 'progress':
      return <ProgressRenderer obj={obj} />;
    case 'team':
      return <TeamRenderer obj={obj} />;
    case 'release':
      return <ReleaseRenderer obj={obj} />;
    default:
      // Unknown type – render a fallback box
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            background: DEFAULT_FILL,
            border: `1px solid ${DEFAULT_STROKE}`,
            borderRadius: 4,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 11,
            color: '#64748b',
            userSelect: 'none',
          }}
        >
          {obj.text}
        </div>
      );
  }
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function CanvasObjectRenderer({
  obj,
  isSelected,
  zoom,
  onMouseDown,
  onDoubleClick,
  onContextMenu,
  onConnectionPointMouseDown,
  onResizeStart,
  showConnectionPoints = false,
  onOpenTask,
}: CanvasObjectRendererProps) {
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseEnter = useCallback(() => setIsHovered(true),  []);
  const handleMouseLeave = useCallback(() => setIsHovered(false), []);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => onMouseDown(e, obj),
    [onMouseDown, obj],
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => onDoubleClick(e, obj),
    [onDoubleClick, obj],
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      onContextMenu(e, obj);
    },
    [onContextMenu, obj],
  );

  const handleResizeStart = useCallback(
    (e: React.MouseEvent, handleIndex: number) => onResizeStart?.(e, obj, handleIndex),
    [onResizeStart, obj],
  );

  const shouldShowConnectionPoints =
    (showConnectionPoints || isHovered) && !isSelected;

  return (
    <div
      data-canvas-object-id={obj.id}
      style={{
        position: 'absolute',
        left:    obj.x,
        top:     obj.y,
        width:   obj.width,
        height:  obj.height,
        transform: `rotate(${obj.rotation ?? 0}deg)`,
        zIndex:  obj.zIndex ?? 1,
        opacity: obj.hidden ? 0.3 : 1,
        // Selection outline
        outline: isSelected ? `${2 / zoom}px solid #2563EB` : 'none',
        outlineOffset: `${2 / zoom}px`,
        borderRadius: obj.type === 'frame' ? 8 : undefined,
        // Pointer
        cursor: 'default',
        boxSizing: 'border-box',
      }}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
      onContextMenu={handleContextMenu}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Object content */}
      <ObjectContent obj={obj} onOpenTask={onOpenTask} />

      {/* Selection handles (8-point resize) */}
      {isSelected && <SelectionHandles zoom={zoom} onResizeStart={handleResizeStart} />}

      {/* Connection points (hover or explicit) */}
      {shouldShowConnectionPoints && (
        <ConnectionPoints
          obj={obj}
          zoom={zoom}
          onConnectionPointMouseDown={onConnectionPointMouseDown}
        />
      )}
    </div>
  );
}
