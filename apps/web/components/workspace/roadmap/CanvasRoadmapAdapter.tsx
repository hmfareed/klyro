'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import { CanvasWorkspace } from './CanvasWorkspace';
import { TaskDetailModal } from '../TaskDetailModal';
import { RoadmapShareModal } from './RoadmapShareModal';
import { exportCanvasAsPng, exportCanvasAsJpeg, exportCanvasAsSvg, exportCanvasAsPdf } from './CanvasExportEngine';
import type { CanvasObject, CanvasConnection, CanvasObjectType } from './useCanvasEngine';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface CanvasRoadmapAdapterProps {
  roadmapId: string;
  roadmapName: string;
  initialItems: any[];       // roadmap items from existing API (RoadmapItem shape)
  initialConnections: any[]; // existing connections from API
  currentProject?: any;
  readOnly?: boolean;
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// Save status type
// ---------------------------------------------------------------------------

type SaveStatus = 'saved' | 'saving' | 'error' | 'dirty';

// ---------------------------------------------------------------------------
// Version history entry type
// ---------------------------------------------------------------------------

interface VersionEntry {
  version: number;
  note?: string;
  createdAt: string;
  createdBy?: string;
}

// ---------------------------------------------------------------------------
// Auto-layout helper
// ---------------------------------------------------------------------------

function autoLayout(index: number): { x: number; y: number } {
  const cols = 4;
  const col = index % cols;
  const row = Math.floor(index / cols);
  return { x: 80 + col * 320, y: 80 + row * 200 };
}

// ---------------------------------------------------------------------------
// Default dimension helpers
// ---------------------------------------------------------------------------

function getDefaultWidth(type: string): number {
  if (type === 'task') return 260;
  if (type === 'milestone') return 200;
  if (type === 'goal') return 220;
  if (type === 'project') return 240;
  if (type === 'header') return 460;
  if (type === 'phase') return 320;
  if (type === 'metric') return 220;
  if (type === 'progress') return 240;
  if (type === 'team') return 240;
  if (type === 'release') return 220;
  return 200;
}

function getDefaultHeight(type: string): number {
  if (type === 'task') return 120;
  if (type === 'milestone') return 64;
  if (type === 'goal') return 80;
  if (type === 'project') return 120;
  if (type === 'header') return 90;
  if (type === 'phase') return 84;
  if (type === 'metric') return 120;
  if (type === 'progress') return 110;
  if (type === 'team') return 130;
  if (type === 'release') return 64;
  return 90;
}

// ---------------------------------------------------------------------------
// Default fill helper
// ---------------------------------------------------------------------------

function defaultFill(type: string): string {
  if (type === 'task') return '#6366f1';
  if (type === 'milestone') return '#1e293b';
  if (type === 'goal') return '#eef2ff';
  if (type === 'project') return '#ffffff';
  return '#ffffff';
}

// ---------------------------------------------------------------------------
// Type mapping: API item.type -> CanvasObjectType
// ---------------------------------------------------------------------------

function mapItemTypeToCanvasType(apiType: string | undefined): CanvasObjectType {
  switch (apiType) {
    case 'task':
      return 'task';
    case 'milestone':
      return 'milestone';
    case 'goal':
      return 'goal';
    case 'project':
      return 'project';
    case 'date':
      return 'date';
    case 'person':
      return 'person';
    case 'text':
      return 'text';
    case 'sticky-note':
    case 'note':
      return 'sticky-note';
    case 'frame':
      return 'frame';
    case 'section':
      return 'section';
    case 'image':
      return 'image';
    case 'link':
      return 'link';
    case 'file':
      return 'file';
    case 'pen':
      return 'pen';
    case 'line':
      return 'line';
    case 'arrow':
      return 'arrow';
    case 'header':
      return 'header';
    case 'phase':
      return 'phase';
    case 'metric':
      return 'metric';
    case 'progress':
      return 'progress';
    case 'team':
      return 'team';
    case 'release':
      return 'release';
    case 'epic':
    case 'feature':
      return 'shape';
    default:
      return 'shape';
  }
}

// ---------------------------------------------------------------------------
// Data conversion: API item -> CanvasObject
// ---------------------------------------------------------------------------

export function convertItemToCanvasObject(item: any, index: number): CanvasObject {
  const apiType: string = item.type ?? 'feature';
  const canvasType = mapItemTypeToCanvasType(apiType);
  const pos = autoLayout(index);

  // Use persisted position if available, else auto-layout
  const x = item.position?.x ?? pos.x;
  const y = item.position?.y ?? pos.y;

  // For phase/epic/feature/release (mapped to 'shape'), always use rounded-rectangle
  // Milestone has no shapeKind (rendered as its own dedicated component)
  // Flowchart kinds (process/decision/data/document/database/terminator) persist via shapeKind
  const shapeKind =
    item.shapeKind ??
    (canvasType === 'shape' ? 'rounded-rectangle' : undefined);

  const now = Date.now();

  return {
    id: item.id ?? item._id ?? String(index),
    type: canvasType,
    x,
    y,
    width: item.width ?? getDefaultWidth(apiType),
    height: item.height ?? getDefaultHeight(apiType),
    rotation: item.rotation ?? 0,
    zIndex: item.zIndex ?? index + 1,
    locked: item.locked ?? false,
    hidden: item.hidden ?? false,
    text: item.title ?? '',
    shapeKind,
    points: item.content?.points ?? undefined,
    frameId: item.frameId ?? null,
    linkedTaskId: item.linkedTaskId ?? null,
    style: {
      fill: item.color || item.style?.fill || defaultFill(apiType),
      stroke: item.style?.stroke ?? '#e2e8f0',
      strokeWidth: item.style?.strokeWidth ?? 1.5,
      borderRadius: item.style?.borderRadius ?? 10,
      textColor: item.style?.textColor ?? '#1e293b',
      fontSize: item.style?.fontSize ?? 13,
      textAlign: item.style?.textAlign ?? 'center',
    },
    liveData: {
      status: item.status,
      progress: item.progress ?? item.content?.value,
      laneId: item.laneId,
      start: item.start,
      end: item.end,
      description: item.description ?? item.content?.description,
      src: item.content?.src ?? item.liveData?.src,
      url: item.content?.url ?? item.liveData?.url,
      displayMode: item.content?.displayMode ?? (item.liveData as any)?.displayMode ?? 'detailed',
      theme: item.content?.theme ?? (item.liveData as any)?.theme ?? 'blue',
      show: item.content?.show ?? (item.liveData as any)?.show,
      key: item.content?.key ?? (item.liveData as any)?.key,
      taskId: item.linkedTaskId ?? item.content?.taskId,
      blockedBy: item.blockedBy ?? item.content?.blockedBy ?? (item.liveData as any)?.blockedBy,
      blocks: item.blocks ?? item.content?.blocks ?? (item.liveData as any)?.blocks,
      isBlocked: item.isBlocked ?? item.content?.isBlocked ?? (item.liveData as any)?.isBlocked,
      unresolvedBlockersCount: item.unresolvedBlockersCount ?? item.content?.unresolvedBlockersCount ?? (item.liveData as any)?.unresolvedBlockersCount,
      commentsCount: item.commentsCount ?? item.content?.commentsCount ?? (item.liveData as any)?.commentsCount ?? (Array.isArray(item.comments) ? item.comments.length : undefined),
      metric: item.content?.metric,
      value: item.content?.value,
      source: item.content?.source,
      members: item.content?.members,
      count: item.content?.count,
      version: item.content?.version,
      icon: item.content?.icon,
      order: item.content?.order,
      date: item.content?.date,
      role: item.content?.role,
      avatarUrl: item.content?.avatarUrl,
    },
    createdAt: now,
    updatedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Data conversion: API connection -> CanvasConnection
// ---------------------------------------------------------------------------

export function convertApiConnectionToCanvas(conn: any): CanvasConnection {
  const isBlocks = conn.semanticType === 'blocks';
  return {
    id: conn.id ?? conn._id ?? String(Math.random()),
    sourceObjectId: conn.sourceObjectId ?? '',
    targetObjectId: conn.targetObjectId ?? '',
    sourceAnchor: conn.sourceAnchor ?? 'right',
    targetAnchor: conn.targetAnchor ?? 'left',
    connectorType: conn.connectionType ?? 'elbow',
    startArrow: conn.startArrow ?? 'none',
    endArrow: conn.endArrow ?? 'arrow',
    label: conn.label,
    style: conn.style ?? {
      stroke: isBlocks ? '#EF4444' : '#94a3b8',
      strokeWidth: isBlocks ? 2 : 1.5,
      strokeDash: isBlocks ? 'dashed' : 'solid',
    },
    semanticType: conn.semanticType,
  };
}

// ---------------------------------------------------------------------------
// Data conversion: CanvasObject -> API item payload
// ---------------------------------------------------------------------------

function convertCanvasObjectToApiItem(obj: CanvasObject): Record<string, unknown> {
  const live = obj.liveData as Record<string, unknown> | undefined;
  // Server CanvasBulkSaveInputSchema only accepts planned/in_progress/done/at_risk/blocked.
  const rawStatus = live?.status as string | undefined;
  const status =
    rawStatus === 'planned' || rawStatus === 'in_progress' || rawStatus === 'done' || rawStatus === 'at_risk' || rawStatus === 'blocked'
      ? rawStatus
      : 'planned';
  const text = (obj.text ?? '').trim();
  // Timeline groups by laneId and places by start quarter — deliverable-type
  // canvas objects without them would be invisible there, so default them.
  // Pure visuals (shape/text/line/arrow/pen/frame/...) stay canvas-only.
  const timelineType = (obj.type === 'task' || obj.type === 'milestone' || obj.type === 'goal' || obj.type === 'project' || obj.type === 'phase' || obj.type === 'release' || obj.type === 'date') as boolean;
  const nowIso = new Date().toISOString();
  return {
    id: obj.id,
    type: obj.type,
    title: text || 'Untitled',
    description: (live?.description as string | undefined) ?? '',
    status,
    progress: (live?.progress as number | undefined) ?? (live?.value as number | undefined),
    laneId: (live?.laneId as string | undefined) ?? (timelineType ? 'core' : undefined),
    start: (live?.start as string | undefined) ?? (timelineType ? nowIso : undefined),
    end: live?.end,
    color: obj.style?.fill,
    position: { x: obj.x, y: obj.y },
    width: obj.width,
    height: obj.height,
    rotation: obj.rotation,
    zIndex: obj.zIndex,
    locked: obj.locked,
    hidden: obj.hidden,
    shapeKind: obj.shapeKind,
    content: {
      points: obj.points,
      src: live?.src,
      url: live?.url,
      text: obj.text,
      displayMode: live?.displayMode,
      theme: live?.theme,
      show: live?.show,
      key: live?.key,
      taskId: live?.taskId,
      blockedBy: live?.blockedBy,
      blocks: live?.blocks,
      isBlocked: live?.isBlocked,
      unresolvedBlockersCount: live?.unresolvedBlockersCount,
      commentsCount: live?.commentsCount,
      metric: live?.metric,
      value: live?.value,
      source: live?.source,
      members: live?.members,
      count: live?.count,
      version: live?.version,
      icon: live?.icon,
      order: live?.order,
      date: live?.date,
      role: live?.role,
      avatarUrl: live?.avatarUrl,
      description: live?.description,
    },
    style: obj.style,
    frameId: obj.frameId,
    linkedTaskId: obj.linkedTaskId ?? (live?.taskId as string | undefined),
  };
}

// ---------------------------------------------------------------------------
// Data conversion: CanvasConnection -> API connection payload
// ---------------------------------------------------------------------------

function convertCanvasConnectionToApi(conn: CanvasConnection): Record<string, unknown> {
  // Server RoadmapConnectionTypeSchema: straight | elbow | curved | orthogonal.
  const connectorType = conn.connectorType === 'bezier' ? 'curved' : conn.connectorType;
  return {
    id: conn.id,
    sourceObjectId: conn.sourceObjectId,
    targetObjectId: conn.targetObjectId,
    sourceAnchor: conn.sourceAnchor,
    targetAnchor: conn.targetAnchor,
    connectionType: connectorType,
    startArrow: conn.startArrow,
    endArrow: conn.endArrow,
    semanticType: conn.semanticType,
    label: conn.label,
    style: conn.style,
  };
}

// ---------------------------------------------------------------------------
// Version History Modal
// ---------------------------------------------------------------------------

interface VersionHistoryModalProps {
  roadmapId: string;
  versions: VersionEntry[];
  loadingVersions: boolean;
  onClose: () => void;
  onRestore: (version: number) => Promise<void>;
  onCreateSnapshot: (note: string) => Promise<void>;
}

function VersionHistoryModal({
  versions,
  loadingVersions,
  onClose,
  onRestore,
  onCreateSnapshot,
}: VersionHistoryModalProps) {
  const [note, setNote] = useState('');
  const [restoringVersion, setRestoringVersion] = useState<number | null>(null);
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);

  async function handleRestore(version: number) {
    if (!confirm(`Restore version ${version}? The current canvas state will be replaced.`)) return;
    setRestoringVersion(version);
    try {
      await onRestore(version);
    } finally {
      setRestoringVersion(null);
    }
  }

  async function handleCreateSnapshot() {
    setCreatingSnapshot(true);
    try {
      await onCreateSnapshot(note.trim());
      setNote('');
    } finally {
      setCreatingSnapshot(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md mx-4 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Version History</h3>
            <p className="text-xs text-slate-500 mt-0.5">Snapshots of this roadmap canvas</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition"
            aria-label="Close version history"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Create snapshot row */}
        <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Snapshot note (optional)…"
            className="flex-1 text-xs bg-white border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-400 text-slate-800 placeholder-slate-400"
            onKeyDown={(e) => { if (e.key === 'Enter' && !creatingSnapshot) handleCreateSnapshot(); }}
          />
          <button
            type="button"
            onClick={handleCreateSnapshot}
            disabled={creatingSnapshot}
            className="px-3 py-1.5 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-lg transition disabled:opacity-50 shrink-0"
          >
            {creatingSnapshot ? 'Saving…' : 'Save snapshot'}
          </button>
        </div>

        {/* Version list */}
        <div className="overflow-y-auto max-h-80 divide-y divide-slate-100">
          {loadingVersions ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading versions…</div>
          ) : versions.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 italic">
              No snapshots yet. Save one above to track canvas history.
            </div>
          ) : (
            versions.map((v) => (
              <div key={v.version} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 group">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-500 bg-slate-100 rounded px-1.5 py-0.5 shrink-0">
                      v{v.version}
                    </span>
                    {v.note && (
                      <span className="text-xs text-slate-700 truncate">{v.note}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[11px] text-slate-400">
                      {new Date(v.createdAt).toLocaleString()}
                    </span>
                    {v.createdBy && (
                      <span className="text-[11px] text-slate-400">· {v.createdBy}</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRestore(v.version)}
                  disabled={restoringVersion === v.version}
                  className="ml-3 shrink-0 px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:bg-blue-50 dark:hover:bg-blue-500/20 border border-transparent hover:border-blue-200 dark:hover:border-blue-500/40 rounded-lg transition disabled:opacity-50 opacity-0 group-hover:opacity-100"
                >
                  {restoringVersion === v.version ? 'Restoring…' : 'Restore'}
                </button>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Toast notification (lightweight, no external dep)
// ---------------------------------------------------------------------------

interface ToastProps {
  message: string;
  variant?: 'info' | 'success' | 'error';
  onDismiss: () => void;
}

function Toast({ message, variant = 'info', onDismiss }: ToastProps) {
  const bg =
    variant === 'success'
      ? 'bg-emerald-600'
      : variant === 'error'
      ? 'bg-rose-600'
      : 'bg-zinc-900 dark:bg-zinc-100 dark:text-black';

  useEffect(() => {
    const id = setTimeout(onDismiss, 3500);
    return () => clearTimeout(id);
  }, [onDismiss]);

  return (
    <div
      className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] ${bg} text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-3 animate-fade-in`}
      role="status"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="hover:opacity-75 transition"
        aria-label="Dismiss"
      >
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5}>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main adapter component
// ---------------------------------------------------------------------------

export function CanvasRoadmapAdapter({
  roadmapId,
  roadmapName,
  initialItems,
  initialConnections,
  currentProject,
  readOnly,
  onClose,
}: CanvasRoadmapAdapterProps) {
  // ---------------------------------------------------------------------------
  // Derived initial canvas state (memoised from props on first render only)
  // ---------------------------------------------------------------------------

  const [canvasObjects] = useState<CanvasObject[]>(() => {
    const map = new Map<string, any>();
    for (const item of initialItems ?? []) {
      const k = item.id || item._id;
      if (k && !map.has(String(k))) map.set(String(k), item);
    }
    return Array.from(map.values()).map((item, index) => convertItemToCanvasObject(item, index));
  });

  const [canvasConnections] = useState<CanvasConnection[]>(() => {
    const map = new Map<string, any>();
    for (const conn of initialConnections ?? []) {
      const k = conn.id || conn._id;
      if (k && !map.has(String(k))) map.set(String(k), conn);
    }
    const list = Array.from(map.values()).map(convertApiConnectionToCanvas);

    // Auto-discover existing task dependencies between items on the canvas
    const connPairs = new Set(list.map((c) => `${c.sourceObjectId}->${c.targetObjectId}`));
    for (const itemB of initialItems ?? []) {
      const rawBlockedBy: any[] = Array.isArray(itemB.blockedBy) ? itemB.blockedBy : [];
      if (rawBlockedBy.length === 0) continue;
      const itemBId = String(itemB.id ?? itemB._id);
      for (const blocker of rawBlockedBy) {
        const blockerId = typeof blocker === 'object' && blocker !== null ? (blocker.id ?? blocker._id) : blocker;
        if (!blockerId) continue;
        const itemA = (initialItems ?? []).find(
          (x: any) => String(x.linkedTaskId || x.id || x._id) === String(blockerId)
        );
        if (!itemA) continue;
        const itemAId = String(itemA.id ?? itemA._id);
        const pairKey = `${itemAId}->${itemBId}`;
        if (!connPairs.has(pairKey)) {
          connPairs.add(pairKey);
          list.push({
            id: `dep-${itemAId}-${itemBId}`,
            sourceObjectId: itemAId,
            targetObjectId: itemBId,
            sourceAnchor: 'right',
            targetAnchor: 'left',
            connectorType: 'elbow',
            startArrow: 'none',
            endArrow: 'arrow',
            label: 'Blocks',
            style: {
              stroke: '#EF4444',
              strokeWidth: 2,
              strokeDash: 'dashed',
            },
            semanticType: 'blocks',
          });
        }
      }
    }

    return list;
  });

  // ---------------------------------------------------------------------------
  // Save status
  // ---------------------------------------------------------------------------

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [projectTasks, setProjectTasks] = useState<
    Array<{
      id: string;
      key?: string;
      title?: string;
      status?: string;
      priority?: string;
      assignee?: string;
      dueDate?: string;
      blockedBy?: any[];
      blocks?: any[];
      isBlocked?: boolean;
      unresolvedBlockersCount?: number;
      commentsCount?: number;
    }>
  >([]);
  const [projectMembers, setProjectMembers] = useState<Array<{ id?: string; name?: string; role?: string; avatarUrl?: string }>>([]);
  const [initialViewport, setInitialViewport] = useState<{ x: number; y: number; zoom: number } | undefined>(undefined);
  const [activeTaskIdForModal, setActiveTaskIdForModal] = useState<string | null>(null);
  const [modalInitialTab, setModalInitialTab] = useState<string | undefined>(undefined);
  const [activeTaskData, setActiveTaskData] = useState<any | null>(null);
  const [loadingTaskModal, setLoadingTaskModal] = useState<boolean>(false);
  const lastPayloadRef = useRef<string | null>(null);

  // ---------------------------------------------------------------------------
  // Version history state
  // ---------------------------------------------------------------------------

  const [versions, setVersions] = useState<VersionEntry[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  // ---------------------------------------------------------------------------
  // Toast state
  // ---------------------------------------------------------------------------

  const [toast, setToast] = useState<{ message: string; variant: 'info' | 'success' | 'error' } | null>(null);

  function showToast(message: string, variant: 'info' | 'success' | 'error' = 'info') {
    setToast({ message, variant });
  }

  function dismissToast() {
    setToast(null);
  }

  // ---------------------------------------------------------------------------
  // Debounced save ref
  // ---------------------------------------------------------------------------

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---------------------------------------------------------------------------
  // Load version history
  // ---------------------------------------------------------------------------

  const loadVersionHistory = useCallback(async () => {
    setLoadingVersions(true);
    try {
      const res = await fetch(`/api/v1/roadmaps/${roadmapId}/versions`);
      if (res.ok) {
        const json = await res.json();
        setVersions(json.data ?? []);
      } else {
        showToast('Failed to load version history', 'error');
      }
    } catch {
      showToast('Failed to load version history', 'error');
    } finally {
      setLoadingVersions(false);
    }
  }, [roadmapId]);

  const refreshProjectTasks = useCallback(async () => {
    const projId = currentProject?.id ?? currentProject?._id;
    if (!projId) return;
    try {
      const res = await fetch(`/api/v1/projects/${projId}/tasks?limit=100`);
      if (res.ok) {
        const json = await res.json();
        const list = json.data?.items ?? json.data ?? [];
        const tasksData = (Array.isArray(list) ? list : []).map((t: any) => {
          const rawBlockedBy = Array.isArray(t.blockedBy) ? t.blockedBy : [];
          const rawBlocks = Array.isArray(t.blocks) ? t.blocks : [];
          const isBlocked = Boolean(
            t.isBlocked ||
            (rawBlockedBy.length > 0 && t.status !== 'done' && t.status !== 'canceled') ||
            t.status === 'blocked'
          );
          const unresolvedBlockersCount =
            typeof t.unresolvedBlockersCount === 'number'
              ? t.unresolvedBlockersCount
              : rawBlockedBy.length;
          const commentsCount =
            typeof t.commentsCount === 'number'
              ? t.commentsCount
              : Array.isArray(t.comments)
              ? t.comments.length
              : 0;
          return {
            id: t.id ?? t._id,
            key: t.key,
            title: t.title,
            status: t.status,
            priority: t.priority,
            assignee: t.assigneeName ?? t.assignee,
            dueDate: t.dueDate,
            blockedBy: rawBlockedBy,
            blocks: rawBlocks,
            isBlocked,
            unresolvedBlockersCount,
            commentsCount,
          };
        });
        setProjectTasks(tasksData);
      }
    } catch { /* non-fatal */ }
  }, [currentProject]);

  useEffect(() => {
    refreshProjectTasks();
    const projId = currentProject?.id ?? currentProject?._id;
    if (!projId) return;
    (async () => {
      try {
        const res = await fetch(`/api/v1/projects/${projId}/members`);
        if (res.ok) {
          const json = await res.json();
          const list = json.data ?? [];
          setProjectMembers(
            (Array.isArray(list) ? list : []).map((m: any) => ({
              id: m.userId ?? m.id ?? m._id,
              name: m.name ?? m.username ?? m.email,
              role: m.role,
              avatarUrl: m.avatarUrl,
            }))
          );
        }
      } catch { /* non-fatal */ }
    })();
  }, [currentProject, refreshProjectTasks]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/v1/roadmaps/${roadmapId}`);
        if (res.ok) {
          const json = await res.json();
          const vp = json.data?.viewport;
          if (vp && typeof vp.x === 'number') setInitialViewport({ x: vp.x, y: vp.y ?? 0, zoom: vp.zoom ?? 1 });
        }
      } catch { /* non-fatal */ }
    })();
  }, [roadmapId]);

  // ---------------------------------------------------------------------------
  // onSave handler (called by CanvasWorkspace on any canvas mutation)
  // Debounced 500ms. Converts CanvasObject[] + CanvasConnection[] -> API payload.
  // Viewport persisted; last payload kept locally for retry (spec §44-46).
  // ---------------------------------------------------------------------------

  const handleSave = useCallback(
    (objects: CanvasObject[], connections: CanvasConnection[], viewport?: { x: number; y: number; zoom: number }) => {
      if (readOnly) return;
      // Cancel any pending debounced save
      if (saveTimerRef.current !== null) {
        clearTimeout(saveTimerRef.current);
      }

      setSaveStatus('dirty');

      saveTimerRef.current = setTimeout(async () => {
        setSaveStatus('saving');
        try {
          const payload = {
            upsertItems: objects.map(convertCanvasObjectToApiItem),
            upsertConnections: connections.map(convertCanvasConnectionToApi),
            viewport,
          };
          lastPayloadRef.current = JSON.stringify(payload);
          try {
            localStorage.setItem(`klyro:roadmap:${roadmapId}:draft`, lastPayloadRef.current);
          } catch { /* storage optional */ }

          const res = await fetch(`/api/v1/roadmaps/${roadmapId}/canvas`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: lastPayloadRef.current,
          });

          if (res.ok) {
            setSaveStatus('saved');
          } else {
            setSaveStatus('error');
            showToast('Failed to save canvas. Changes stored locally.', 'error');
          }
        } catch {
          setSaveStatus('error');
          showToast('Network error while saving. Changes stored locally.', 'error');
        }
      }, 500);
    },
    [roadmapId]
  );

  const handleRetrySave = useCallback(async () => {
    if (!lastPayloadRef.current) return;
    // Migrate pre-fix drafts stored as {items, connections} to the
    // server's {upsertItems, upsertConnections} shape.
    try {
      const parsed = JSON.parse(lastPayloadRef.current) as Record<string, unknown>;
      if (parsed && !parsed.upsertItems && (parsed as any).items) {
        const migrated = {
          upsertItems: (parsed as any).items,
          upsertConnections: (parsed as any).connections ?? [],
          viewport: (parsed as any).viewport,
        };
        lastPayloadRef.current = JSON.stringify(migrated);
      }
    } catch { /* keep payload as-is */ }
    setSaveStatus('saving');
    try {
      const res = await fetch(`/api/v1/roadmaps/${roadmapId}/canvas`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: lastPayloadRef.current,
      });
      if (res.ok) setSaveStatus('saved');
      else setSaveStatus('error');
    } catch {
      setSaveStatus('error');
    }
  }, [roadmapId]);

  const handleRoadmapMeta = useCallback(async (patch: { name?: string; description?: string }) => {
    try {
      await fetch(`/api/v1/roadmaps/${roadmapId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
    } catch { /* non-fatal */ }
  }, [roadmapId]);

  // ---------------------------------------------------------------------------
  // onExport handler
  // ---------------------------------------------------------------------------

  const handleExport = useCallback(
    async (
      format: 'json' | 'svg' | 'pdf' | 'png' | 'jpg' | 'jpeg' | 'heic',
      objects: CanvasObject[] = [],
      connections: CanvasConnection[] = [],
      opts?: {
        area?: string;
        quality?: string;
        background?: boolean;
        taskInfo?: boolean;
        dates?: boolean;
        branding?: boolean;
        selectedIds?: string[];
        viewport?: { x: number; y: number; zoom: number; width?: number; height?: number };
      }
    ) => {
      const title = roadmapName || 'Roadmap';
      const projectName = currentProject?.name;
      const isSelectedArea = opts?.area === 'selected';
      const selectedSet = new Set(opts?.selectedIds ?? []);

      // Filter data if user selected "Selected objects"
      const exportObjects = isSelectedArea && selectedSet.size > 0
        ? objects.filter((o) => selectedSet.has(o.id))
        : objects;
      const exportConnections = isSelectedArea && selectedSet.size > 0
        ? connections.filter((c) => selectedSet.has(c.sourceObjectId) && selectedSet.has(c.targetObjectId))
        : connections;

      const scale = opts?.quality === 'standard' ? 1 : opts?.quality === 'print' ? 3 : 2;

      const exportOptions = {
        title,
        projectName,
        scale,
        area: (opts?.area as any) || 'entire',
        selectedIds: opts?.selectedIds,
        viewport: opts?.viewport,
        includeBackground: opts?.background !== false,
        includeTaskInfo: opts?.taskInfo !== false,
        includeDates: opts?.dates !== false,
        includeBranding: opts?.branding !== false,
        background: opts?.background === false ? 'transparent' : '#F8FAFC',
      };

      if (format === 'json') {
        const data = {
          roadmapId,
          roadmapName,
          exportedAt: new Date().toISOString(),
          project: projectName,
          scope: opts?.area || 'entire',
          quality: opts?.quality || 'standard',
          items: exportObjects.map(convertCanvasObjectToApiItem),
          connections: exportConnections.map(convertCanvasConnectionToApi),
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${title.toLowerCase().replace(/\s+/g, '-')}-canvas.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Canvas exported as JSON', 'success');
        return;
      }

      if (format === 'svg') {
        try {
          exportCanvasAsSvg(exportObjects, exportConnections, exportOptions);
          showToast('Canvas exported as SVG', 'success');
        } catch {
          window.open(`/api/v1/roadmaps/${roadmapId}/export?format=svg`, '_blank');
        }
        return;
      }

      if (format === 'pdf') {
        try {
          exportCanvasAsPdf(exportObjects, exportConnections, exportOptions);
          showToast('PDF print preview opened', 'success');
        } catch (err: any) {
          showToast(err?.message || 'Failed to open PDF preview', 'error');
        }
        return;
      }

      if (format === 'jpg' || format === 'jpeg') {
        try {
          await exportCanvasAsJpeg(exportObjects, exportConnections, exportOptions);
          showToast('Canvas exported as JPEG', 'success');
        } catch (err: any) {
          // Fallback to server export for large roadmaps or canvas errors
          showToast('Rendering via background worker...', 'info');
          try {
            const res = await fetch(`/api/v1/roadmaps/${roadmapId}/export/async`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ format: 'jpeg', ...opts }),
            });
            const data = await res.json();
            if (data?.data?.downloadUrl) {
              window.open(data.data.downloadUrl, '_blank');
              showToast('JPEG download initiated', 'success');
              return;
            }
          } catch { /* ignore fallback error */ }
          showToast('Failed to export JPEG. Please try SVG or PDF.', 'error');
        }
        return;
      }

      if (format === 'png' || format === 'heic') {
        try {
          await exportCanvasAsPng(exportObjects, exportConnections, exportOptions);
          showToast(`Canvas exported as ${format.toUpperCase()}`, 'success');
        } catch (err: any) {
          // Fallback to server export for large roadmaps
          showToast('Rendering via background worker...', 'info');
          try {
            const res = await fetch(`/api/v1/roadmaps/${roadmapId}/export/async`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ format: 'png', ...opts }),
            });
            const data = await res.json();
            if (data?.data?.downloadUrl) {
              window.open(data.data.downloadUrl, '_blank');
              showToast('PNG download initiated', 'success');
              return;
            }
          } catch { /* ignore fallback error */ }
          showToast('Failed to export image. Please try SVG or PDF.', 'error');
        }
        return;
      }
    },
    [roadmapId, roadmapName, currentProject]
  );

  const handleLinkTask = useCallback(
    async (objectId: string, taskId: string): Promise<void> => {
      try {
        const res = await fetch(`/api/v1/roadmaps/${roadmapId}/items/${objectId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ linkedTaskId: taskId, type: 'task' }),
        });
        if (res.ok) showToast('Task linked', 'success');
        else showToast('Link saved locally (server sync pending).', 'info');
      } catch { /* non-fatal: canvas liveData already updated locally */ }
    },
    [roadmapId]
  );

  const handleCreateTask = useCallback(
    async (input: { title: string; assignee?: string; status?: string; priority?: string; start?: string; due?: string }) => {
      const projId = currentProject?.id ?? currentProject?._id;
      if (!projId) {
        showToast('No project selected.', 'error');
        return null;
      }
      try {
        const res = await fetch(`/api/v1/projects/${projId}/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: input.title,
            assignee: input.assignee,
            status: input.status ?? 'todo',
            priority: input.priority ?? 'medium',
            dueDate: input.due,
          }),
        });
        if (!res.ok) {
          showToast('Failed to create task.', 'error');
          return null;
        }
        const json = await res.json();
        const t = json.data;
        const entry = { id: t.id ?? t._id, key: t.key, title: t.title, status: t.status, priority: t.priority, assignee: input.assignee, dueDate: input.due };
        setProjectTasks((prev) => [entry, ...prev]);
        showToast(`Task created: ${entry.key ?? 'new task'}`, 'success');
        return { id: entry.id, key: entry.key };
      } catch {
        showToast('Network error while creating task.', 'error');
        return null;
      }
    },
    [currentProject]
  );

  const handleOpenTask = useCallback(
    async (taskId: string, initialTab?: string) => {
      setModalInitialTab(initialTab);
      setActiveTaskIdForModal(taskId);
      const cached = projectTasks.find((t) => t.id === taskId);
      setActiveTaskData(cached ? { ...cached, id: taskId } : { id: taskId, title: 'Loading…' });
      setLoadingTaskModal(true);

      try {
        const res = await fetch(`/api/v1/tasks/${taskId}?include=subtasks,dependencies,comments`);
        if (res.ok) {
          const json = await res.json();
          const task = json.data;
          if (task) {
            if (json.included) {
              task.dependencies = json.included.dependencies;
              task.comments = json.included.comments;
              task.subtasks = json.included.subtasks;
            }
            setActiveTaskData(task);
          }
        } else {
          showToast('Failed to load task details', 'error');
        }
      } catch {
        showToast('Network error loading task', 'error');
      } finally {
        setLoadingTaskModal(false);
      }
    },
    [projectTasks]
  );

  const handleUpdateTaskDetail = useCallback(
    async (taskId: string, updates: Record<string, any>): Promise<boolean | void> => {
      try {
        const res = await fetch(`/api/v1/tasks/${taskId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates),
        });
        if (res.ok) {
          const json = await res.json();
          setActiveTaskData((prev: any) => (prev ? { ...prev, ...updates, ...json.data } : null));
          setProjectTasks((prev) =>
            prev.map((t) => (t.id === taskId ? { ...t, ...updates } : t))
          );
          showToast('Task updated', 'success');
          return true;
        } else {
          const err = await res.json().catch(() => ({}));
          showToast(err?.error?.message || err?.error || 'Failed to update task', 'error');
          return false;
        }
      } catch {
        showToast('Network error updating task', 'error');
        return false;
      }
    },
    []
  );

  const handleDeleteTaskDetail = useCallback(
    async (taskId: string): Promise<void> => {
      try {
        const res = await fetch(`/api/v1/tasks/${taskId}`, { method: 'DELETE' });
        if (res.ok) {
          setProjectTasks((prev) => prev.filter((t) => t.id !== taskId));
          setActiveTaskIdForModal(null);
          setActiveTaskData(null);
          showToast('Task deleted', 'success');
        } else {
          showToast('Failed to delete task', 'error');
        }
      } catch {
        showToast('Network error deleting task', 'error');
      }
    },
    []
  );

  const handleConnectionSemanticChange = useCallback(
    async (conn: CanvasConnection) => {
      const sourceObj = canvasObjects.find((o) => o.id === conn.sourceObjectId);
      const targetObj = canvasObjects.find((o) => o.id === conn.targetObjectId);
      const sourceTaskId = (sourceObj?.linkedTaskId || (sourceObj?.liveData as any)?.taskId || (sourceObj?.liveData as any)?.id) as string | undefined;
      const targetTaskId = (targetObj?.linkedTaskId || (targetObj?.liveData as any)?.taskId || (targetObj?.liveData as any)?.id) as string | undefined;
      if (!sourceTaskId || !targetTaskId) return;

      if (conn.semanticType === 'blocks') {
        try {
          const res = await fetch(`/api/v1/tasks/${targetTaskId}/dependencies`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetTaskId: sourceTaskId, type: 'blocked_by' }),
          });
          if (res.ok) {
            showToast('Dependency created: Task is blocked', 'success');
            refreshProjectTasks();
          }
        } catch { /* non-fatal */ }
      } else if (!conn.semanticType) {
        try {
          await fetch(`/api/v1/tasks/${targetTaskId}/dependencies/${sourceTaskId}?type=blocked_by`, {
            method: 'DELETE',
          });
          refreshProjectTasks();
        } catch { /* non-fatal */ }
      }
    },
    [canvasObjects, refreshProjectTasks]
  );

  // ---------------------------------------------------------------------------
  // onConvertToTask handler
  // ---------------------------------------------------------------------------

  const handleConvertToTask = useCallback(
    async (objectId: string): Promise<void> => {
      const projId = currentProject?.id ?? currentProject?._id;
      if (!projId) {
        showToast('No project selected for task conversion.', 'error');
        return;
      }

      try {
        const res = await fetch(
          `/api/v1/roadmaps/${roadmapId}/items/${objectId}/convert-to-task`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ projectId: projId }),
          }
        );

        if (res.ok) {
          const json = await res.json();
          const taskKey = json.data?.key ?? json.data?.id ?? 'new task';
          showToast(`Task created: ${taskKey}`, 'success');
        } else {
          const errJson = await res.json().catch(() => ({}));
          showToast(errJson?.error ?? 'Failed to convert to task.', 'error');
        }
      } catch {
        showToast('Network error while converting to task.', 'error');
      }
    },
    [roadmapId, currentProject]
  );

  // ---------------------------------------------------------------------------
  // onShare handler
  // ---------------------------------------------------------------------------

  const handleShare = useCallback(async (): Promise<void> => {
    setShowShareModal(true);
  }, []);

  // ---------------------------------------------------------------------------
  // Version history handlers
  // ---------------------------------------------------------------------------

  const handleOpenVersionHistory = useCallback(async () => {
    setShowVersionHistory(true);
    await loadVersionHistory();
  }, [loadVersionHistory]);

  const handleCreateSnapshot = useCallback(
    async (note: string): Promise<void> => {
      try {
        const res = await fetch(`/api/v1/roadmaps/${roadmapId}/versions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ note }),
        });

        if (res.ok) {
          const json = await res.json();
          setVersions((prev) => [json.data, ...prev]);
          showToast('Snapshot saved', 'success');
        } else {
          showToast('Failed to save snapshot.', 'error');
        }
      } catch {
        showToast('Network error while saving snapshot.', 'error');
      }
    },
    [roadmapId]
  );

  const handleRestoreVersion = useCallback(
    async (version: number): Promise<void> => {
      try {
        const res = await fetch(
          `/api/v1/roadmaps/${roadmapId}/versions/${version}/restore`,
          { method: 'POST' }
        );

        if (res.ok) {
          showToast(`Version ${version} restored. Refresh to see changes.`, 'success');
          setShowVersionHistory(false);
        } else {
          showToast('Failed to restore version.', 'error');
        }
      } catch {
        showToast('Network error while restoring version.', 'error');
      }
    },
    [roadmapId]
  );

  // ---------------------------------------------------------------------------
  // Cleanup debounce timer on unmount
  // ---------------------------------------------------------------------------

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <>
      <CanvasWorkspace
        roadmapId={roadmapId}
        roadmapName={roadmapName}
        roadmapDescription={(initialItems as any[]).length ? (initialItems[0] as any)?.roadmapDescription : undefined}
        initialObjects={canvasObjects}
        initialConnections={canvasConnections}
        initialViewport={initialViewport}
        saveStatus={saveStatus}
        onSave={handleSave}
        onExport={handleExport}
        onConvertToTask={handleConvertToTask}
        onRetrySave={handleRetrySave}
        onRoadmapMeta={handleRoadmapMeta}
        projectTasks={projectTasks}
        projectMembers={projectMembers}
        onCreateTask={handleCreateTask}
        onLinkTask={handleLinkTask}
        onOpenTask={handleOpenTask}
        onConnectionSemanticChange={handleConnectionSemanticChange}
        onShare={handleShare}
        onVersionHistory={handleOpenVersionHistory}
        onClose={onClose}
        currentProject={currentProject}
        readOnly={readOnly}
      />

      {/* Roadmap Share Modal */}
      {showShareModal && (
        <RoadmapShareModal
          roadmapId={roadmapId}
          roadmapName={roadmapName}
          isOpen={showShareModal}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {/* Task Detail Modal with live dependencies & bidirectional canvas sync */}
      {activeTaskIdForModal && (
        <TaskDetailModal
          task={activeTaskData}
          initialTab={modalInitialTab}
          onClose={() => {
            setActiveTaskIdForModal(null);
            setActiveTaskData(null);
            setModalInitialTab(undefined);
            refreshProjectTasks();
          }}
          onUpdate={handleUpdateTaskDetail}
          onDelete={handleDeleteTaskDetail}
          onOpenTask={(t) => {
            const nextId = t?.id || t?._id || (typeof t === 'string' ? t : null);
            if (nextId) handleOpenTask(nextId);
          }}
          projects={currentProject ? [currentProject] : []}
        />
      )}

      {/* Version history modal */}
      {showVersionHistory && (
        <VersionHistoryModal
          roadmapId={roadmapId}
          versions={versions}
          loadingVersions={loadingVersions}
          onClose={() => setShowVersionHistory(false)}
          onRestore={handleRestoreVersion}
          onCreateSnapshot={handleCreateSnapshot}
        />
      )}

      {/* Toast notification */}
      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          onDismiss={dismissToast}
        />
      )}
    </>
  );
}
