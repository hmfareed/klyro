'use client';

import React, { useRef, useCallback, useEffect, useState } from 'react';
import {
  useCanvasEngine,
  CanvasObject,
  CanvasConnection,
  CanvasObjectType,
  ShapeKind,
  ToolType,
  AnchorPoint,
} from './useCanvasEngine';
import { CanvasToolPanel } from './CanvasToolPanel';
import { CanvasObjectRenderer } from './CanvasObjectRenderer';
import { CanvasConnectors } from './CanvasConnectors';
import CanvasPropertiesPanel from './CanvasPropertiesPanel';
import { Logo } from '../../Logo';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Grid,
  Magnet,
  Undo2,
  Redo2,
  Download,
  Share2,
  History,
  Plus,
  X,
  ChevronDown,
  Layers,
  Save,
  Eye,
} from 'lucide-react';

type SaveState = 'saved' | 'saving' | 'error' | 'dirty';

function SavePopup({ status, onRetry, onDismiss }: { status: 'saved' | 'error'; onRetry?: () => void; onDismiss: () => void }) {
  if (status === 'saved') {
    return (
      <div role="status" className="absolute right-0 top-full mt-2 z-50 inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900/60 shadow-lg whitespace-nowrap animate-fade-in">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Saved ✓
      </div>
    );
  }
  return (
    <div role="alert" className="absolute right-0 top-full mt-2 z-50 inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900/60 shadow-lg whitespace-nowrap">
      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Couldn&apos;t save — kept locally
      {onRetry && <button type="button" onClick={() => { onRetry(); onDismiss(); }} className="underline hover:no-underline ml-1">Retry</button>}
      <button type="button" onClick={onDismiss} className="ml-1 text-rose-400 hover:text-rose-700" aria-label="Dismiss">
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

function ExportDialog({ open, objectsCount, selectedCount = 0, onClose, onConfirm }: {
  open: boolean;
  objectsCount: number;
  selectedCount?: number;
  onClose: () => void;
  onConfirm: (format: 'png' | 'jpg' | 'jpeg' | 'heic' | 'pdf' | 'svg' | 'json', opts: { area: string; quality: string; background: boolean; taskInfo: boolean; dates: boolean; branding: boolean }) => void;
}) {
  const [format, setFormat] = useState<'png' | 'jpg' | 'jpeg' | 'heic' | 'pdf' | 'svg' | 'json'>('png');
  const [area, setArea] = useState('entire');
  const [quality, setQuality] = useState('high');
  const [background, setBackground] = useState(true);
  const [taskInfo, setTaskInfo] = useState(true);
  const [dates, setDates] = useState(true);
  const [branding, setBranding] = useState(true);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Export Roadmap <span className="font-medium text-slate-400">· {objectsCount} objects</span></h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="Close export"><X className="w-4 h-4" /></button>
        </div>
        <div>
          <div className="font-semibold text-slate-600 mb-1.5">Format</div>
          <div className="flex flex-wrap gap-1.5">
            {(['png', 'jpg', 'jpeg', 'heic', 'pdf', 'svg', 'json'] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFormat(f)} className={`px-2.5 py-1.5 rounded-lg border font-bold uppercase ${format === f ? 'bg-slate-900 text-white border-slate-900 dark:bg-[#0C66E4] dark:text-white dark:border-[#0C66E4]' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'}`}>{f}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="font-semibold text-slate-600 mb-1.5">Area</div>
          <div className="flex flex-wrap gap-1.5">
            {[['entire', 'Entire roadmap'], ['viewport', 'Current viewport'], ['selected', 'Selected objects'], ['frame', 'Frame']].map(([v, l]) => (
              <button key={v} type="button" onClick={() => setArea(v)} className={`px-2.5 py-1.5 rounded-lg border font-semibold ${area === v ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-500/40' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'}`}>{l}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="font-semibold text-slate-600 mb-1.5">Quality</div>
          <div className="flex gap-1.5">
            {[['standard', 'Standard'], ['high', 'High'], ['print', 'Print']].map(([v, l]) => (
              <button key={v} type="button" onClick={() => setQuality(v)} className={`px-2.5 py-1.5 rounded-lg border font-semibold ${quality === v ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-500/40' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'}`}>{l}</button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {[[background, setBackground, 'Background'], [taskInfo, setTaskInfo, 'Task information'], [dates, setDates, 'Dates'], [branding, setBranding, 'Klyro branding']].map(([v, set, l], i) => (
            <label key={i} className="flex items-center gap-2 font-medium text-slate-600">
              <input type="checkbox" checked={v as boolean} onChange={(e) => (set as (b: boolean) => void)(e.target.checked)} className="accent-[#2563EB]" /> {l as string}
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold">Cancel</button>
          <button type="button" onClick={() => { onConfirm(format, { area, quality, background, taskInfo, dates, branding }); onClose(); }} className="px-4 py-2 rounded-xl bg-[#0C66E4] hover:bg-[#0052CC] text-white font-semibold">Export</button>
        </div>
      </div>
    </div>
  );
}

function TaskModal({ objectId, objectTitle, tasks, members, onClose, onPick, onCreate }: {
  objectId: string;
  objectTitle: string;
  tasks: Array<{ id: string; key?: string; title?: string; status?: string; priority?: string; assignee?: string; dueDate?: string }>;
  members: Array<{ id?: string; name?: string; role?: string }>;
  onClose: () => void;
  onPick: (taskId: string, opts: { displayMode: string; theme: string }) => void;
  onCreate: (input: { title: string; assignee?: string; status?: string; priority?: string; start?: string; due?: string }) => Promise<{ id: string; key?: string } | null>;
}) {
  const [tab, setTab] = useState<'existing' | 'new'>('existing');
  const [query, setQuery] = useState('');
  const [displayMode, setDisplayMode] = useState('detailed');
  const [theme, setTheme] = useState('blue');
  const [title, setTitle] = useState(objectTitle && objectTitle !== 'task' ? objectTitle : '');
  const [assignee, setAssignee] = useState('');
  const [status, setStatus] = useState('planned');
  const [priority, setPriority] = useState('medium');
  const [due, setDue] = useState('');
  const [busy, setBusy] = useState(false);
  const filtered = tasks.filter((t) => !query || `${t.key ?? ''} ${t.title ?? ''}`.toLowerCase().includes(query.toLowerCase())).slice(0, 30);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Create Task</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="Close"><X className="w-4 h-4" /></button>
        </div>
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
          {(['existing', 'new'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={`flex-1 rounded-lg px-2 py-1.5 font-bold capitalize ${tab === t ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}>{t === 'existing' ? 'Existing task' : 'Create new task'}</button>
          ))}
        </div>
        {tab === 'existing' ? (
          <>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks…" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-blue-400" />
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
              {filtered.map((t) => (
                <button key={t.id} type="button" onClick={() => onPick(t.id, { displayMode, theme })} className="w-full text-left px-3 py-2 hover:bg-blue-50 dark:hover:bg-blue-500/20 transition">
                  <div className="font-bold text-slate-800">{t.key ? `${t.key} — ` : ''}{t.title ?? 'Untitled'}</div>
                  <div className="text-[11px] text-slate-400 capitalize">{t.status?.replace(/_/g, ' ') ?? ''}{t.assignee ? ` · ${t.assignee}` : ''}</div>
                </button>
              ))}
              {filtered.length === 0 && <div className="px-3 py-6 text-center text-slate-400 italic">No tasks found.</div>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 font-semibold text-slate-500">Display
                <select value={displayMode} onChange={(e) => setDisplayMode(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-800">
                  {['compact', 'standard', 'detailed', 'progress', 'minimal', 'timeline'].map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
              <label className="space-y-1 font-semibold text-slate-500">Theme
                <select value={theme} onChange={(e) => setTheme(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-800">
                  {['blue', 'purple', 'green', 'orange', 'pink', 'neutral'].map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
            </div>
          </>
        ) : (
          <>
            <label className="block space-y-1 font-semibold text-slate-500">Title
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Frontend Development" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-blue-400" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 font-semibold text-slate-500">Assignee
                <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-800">
                  <option value="">Unassigned</option>
                  {members.map((m) => <option key={m.id ?? m.name} value={m.name ?? ''}>{m.name}</option>)}
                </select>
              </label>
              <label className="space-y-1 font-semibold text-slate-500">Status
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-800">
                  {['planned', 'in_progress', 'review', 'done', 'blocked'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 font-semibold text-slate-500">Priority
                <select value={priority} onChange={(e) => setPriority(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-800">
                  {['low', 'medium', 'high', 'critical'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className="space-y-1 font-semibold text-slate-500">Due
                <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-800" />
              </label>
            </div>
            <button
              type="button"
              disabled={!title.trim() || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const created = await onCreate({ title: title.trim(), assignee: assignee || undefined, status, priority, due: due || undefined });
                  if (created) onPick(created.id, { displayMode, theme });
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-white font-bold"
            >
              {busy ? 'Creating…' : 'Create Task'}
            </button>
            <span className="hidden">{objectId}</span>
          </>
        )}
      </div>
    </div>
  );
}

export interface CanvasWorkspaceProps {
  roadmapId: string;
  roadmapName: string;
  roadmapDescription?: string;
  initialObjects: CanvasObject[];
  initialConnections: CanvasConnection[];
  initialViewport?: { x: number; y: number; zoom: number };
  saveStatus: 'saved' | 'saving' | 'error' | 'dirty';
  onSave: (objects: CanvasObject[], connections: CanvasConnection[], viewport?: { x: number; y: number; zoom: number }) => void;
  onExport: (
    format: 'png' | 'jpg' | 'jpeg' | 'heic' | 'pdf' | 'svg' | 'json',
    objects?: CanvasObject[],
    connections?: CanvasConnection[],
    options?: {
      area?: string;
      quality?: string;
      background?: boolean;
      taskInfo?: boolean;
      dates?: boolean;
      branding?: boolean;
      selectedIds?: string[];
      viewport?: { x: number; y: number; zoom: number; width?: number; height?: number };
    }
  ) => void;
  onShare: () => void;
  onVersionHistory: () => void;
  onAddObject?: (obj: CanvasObject) => void;
  onConvertToTask?: (objectId: string) => void;
  onRetrySave?: () => void;
  onRoadmapMeta?: (patch: { name?: string; description?: string }) => void;
  projectTasks?: Array<{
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
  }>;
  projectMembers?: Array<{ id?: string; name?: string; role?: string; avatarUrl?: string }>;
  onCreateTask?: (input: { title: string; assignee?: string; status?: string; priority?: string; start?: string; due?: string }) => Promise<{ id: string; key?: string } | null>;
  onLinkTask?: (objectId: string, taskId: string, opts?: { displayMode?: string; theme?: string }) => void;
  onOpenTask?: (taskId: string, initialTab?: string) => void;
  onConnectionSemanticChange?: (conn: CanvasConnection) => void;
  currentProject?: unknown;
  readOnly?: boolean;
  onClose?: () => void;
}

export function CanvasWorkspace({
  roadmapId: _roadmapId,
  roadmapName: initialRoadmapName,
  roadmapDescription,
  initialObjects,
  initialConnections,
  initialViewport,
  saveStatus,
  onSave,
  onExport,
  onShare,
  onVersionHistory,
  onConvertToTask,
  onRetrySave,
  onRoadmapMeta,
  projectTasks,
  projectMembers,
  onCreateTask,
  onLinkTask,
  onOpenTask,
  onConnectionSemanticChange,
  readOnly,
  onClose,
}: CanvasWorkspaceProps) {
  const engine = useCanvasEngine(initialObjects, initialConnections);
  const viewportInitRef = useRef(false);

  const { objects, connections, selectedIds, activeTool, viewport, grid, snapToGrid } = engine.state;
  const { canUndo, canRedo } = engine;

  const [roadmapName, setRoadmapName] = useState(initialRoadmapName);
  const [isEditingName, setIsEditingName] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showTools, setShowTools] = useState(true);
  const [isPresentation, setIsPresentation] = useState(false);
  const [selectedConnectionIds, setSelectedConnectionIds] = useState<string[]>([]);
  const [taskModalObjectId, setTaskModalObjectId] = useState<string | null>(null);

  const canvasContainerRef = useRef<HTMLDivElement>(null);

  const isPanning = useRef(false);
  const panStart = useRef({ x: 0, y: 0 });
  const isDragging = useRef(false);
  const dragStartPos = useRef({ x: 0, y: 0 });
  const dragObjectStartPositions = useRef<Record<string, { x: number; y: number }>>({});

  const drawingShape = useRef(false);
  const drawStart = useRef({ x: 0, y: 0 });
  const penPoints = useRef<{ x: number; y: number }[]>([]);
  const spaceHeld = useRef(false);
  const prevTool = useRef<ToolType>('select');

  const resizeRef = useRef<{
    objectId: string;
    handleIndex: number;
    startX: number;
    startY: number;
    orig: { x: number; y: number; width: number; height: number };
  } | null>(null);

  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [drawEnd, setDrawEnd] = useState<{ x: number; y: number } | null>(null);
  const [selectionBox, setSelectionBox] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; objectId: string } | null>(null);
  const [editingObjectId, setEditingObjectId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [draftConnection, setDraftConnection] = useState<{
    fromObjectId: string;
    fromAnchor: AnchorPoint;
    toX: number;
    toY: number;
  } | null>(null);

  const screenToCanvas = useCallback(
    (e: MouseEvent | React.MouseEvent | React.WheelEvent) => {
      if (!canvasContainerRef.current) return { x: 0, y: 0 };
      const rect = canvasContainerRef.current.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left - viewport.x) / viewport.zoom,
        y: (e.clientY - rect.top - viewport.y) / viewport.zoom,
      };
    },
    [viewport]
  );

  // Restore persisted viewport once
  useEffect(() => {
    if (!viewportInitRef.current && initialViewport) {
      viewportInitRef.current = true;
      engine.setViewport({ x: initialViewport.x ?? 0, y: initialViewport.y ?? 0, zoom: initialViewport.zoom ?? 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialViewport]);

  // Live sync of project tasks & dependency states into linked canvas objects
  const prevTasksJsonRef = useRef('');
  useEffect(() => {
    if (!projectTasks || projectTasks.length === 0) return;
    const currentJson = JSON.stringify(projectTasks);
    if (currentJson === prevTasksJsonRef.current) return;
    prevTasksJsonRef.current = currentJson;

    const taskMap = new Map(projectTasks.map((t) => [t.id, t]));

    for (const obj of engine.state.objects) {
      const taskId = (obj.linkedTaskId || (obj.liveData as any)?.taskId || (obj.liveData as any)?.id) as string | undefined;
      if (!taskId) continue;
      const t = taskMap.get(taskId);
      if (!t) continue;

      const live = (obj.liveData as Record<string, unknown>) ?? {};
      const statusChanged = t.status !== undefined && t.status !== live.status;
      const priorityChanged = t.priority !== undefined && t.priority !== live.priority;
      const titleChanged = t.title !== undefined && t.title !== obj.text;
      const assigneeChanged = t.assignee !== undefined && t.assignee !== live.assignee;
      const dueChanged = t.dueDate !== undefined && t.dueDate !== live.dueDate;
      const blockedByChanged = t.blockedBy !== undefined && JSON.stringify(t.blockedBy) !== JSON.stringify(live.blockedBy);
      const blocksChanged = t.blocks !== undefined && JSON.stringify(t.blocks) !== JSON.stringify(live.blocks);
      const isBlockedChanged = t.isBlocked !== undefined && Boolean(t.isBlocked) !== Boolean(live.isBlocked);
      const countChanged = t.unresolvedBlockersCount !== undefined && t.unresolvedBlockersCount !== live.unresolvedBlockersCount;

      if (
        statusChanged ||
        priorityChanged ||
        titleChanged ||
        assigneeChanged ||
        dueChanged ||
        blockedByChanged ||
        blocksChanged ||
        isBlockedChanged ||
        countChanged
      ) {
        engine.updateObject(
          obj.id,
          {
            ...(titleChanged && t.title ? { text: t.title } : {}),
            liveData: {
              ...live,
              key: t.key ?? live.key,
              status: t.status ?? live.status,
              priority: t.priority ?? live.priority,
              assignee: t.assignee ?? live.assignee,
              dueDate: t.dueDate ?? live.dueDate,
              blockedBy: t.blockedBy ?? live.blockedBy,
              blocks: t.blocks ?? live.blocks,
              isBlocked: t.isBlocked !== undefined ? t.isBlocked : live.isBlocked,
              unresolvedBlockersCount: t.unresolvedBlockersCount !== undefined ? t.unresolvedBlockersCount : live.unresolvedBlockersCount,
            },
          },
          { recordHistory: false }
        );
      }
    }
  }, [projectTasks, engine]);

  // Autosave (objects + connections + viewport, debounced; drag persists on release)
  // Gated by the Auto-save toggle — manual Save always works.
  const [autoSave, setAutoSave] = useState(true);
  // Transient save popup — appears only when a save completes or fails, never static.
  const [savePopup, setSavePopup] = useState<'saved' | 'error' | null>(null);
  const prevSaveStatus = useRef<SaveState>(saveStatus);
  const savePopupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const prev = prevSaveStatus.current;
    prevSaveStatus.current = saveStatus;
    if (savePopupTimer.current) clearTimeout(savePopupTimer.current);
    if (saveStatus === 'saved' && (prev === 'saving' || prev === 'dirty' || prev === 'error')) {
      setSavePopup('saved');
      savePopupTimer.current = setTimeout(() => setSavePopup(null), 2500);
    } else if (saveStatus === 'error') {
      setSavePopup('error');
    } else if (saveStatus === 'saving' || saveStatus === 'dirty') {
      setSavePopup(null);
    }
    return () => {
      if (savePopupTimer.current) clearTimeout(savePopupTimer.current);
    };
  }, [saveStatus]);
  useEffect(() => {
    if (!autoSave) {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      return;
    }
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      onSave(objects, connections, { x: viewport.x, y: viewport.y, zoom: viewport.zoom });
    }, 1200);
    return () => {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    };
  }, [objects, connections, viewport.x, viewport.y, viewport.zoom, onSave, autoSave]);

  const handleManualSave = useCallback(() => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    onSave(objects, connections, { x: viewport.x, y: viewport.y, zoom: viewport.zoom });
  }, [objects, connections, viewport.x, viewport.y, viewport.zoom, onSave]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === ' ') {
        if (!spaceHeld.current) {
          spaceHeld.current = true;
          prevTool.current = activeTool;
          engine.setActiveTool('pan');
        }
        e.preventDefault();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && (selectedIds.length > 0 || selectedConnectionIds.length > 0)) {
        if (selectedIds.length > 0) engine.deleteSelected();
        for (const cid of selectedConnectionIds) engine.deleteConnection(cid);
        setSelectedConnectionIds([]);
      } else if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        engine.undo();
      } else if ((e.key === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey) || (e.key === 'y' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        engine.redo();
      } else if (e.key === 'd' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        engine.duplicateSelected();
      } else if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        engine.selectAll();
      } else if (e.key === 'Escape') {
        if (editingObjectId) {
          setEditingObjectId(null);
        } else if (contextMenu) {
          setContextMenu(null);
        } else if (draftConnection) {
          setDraftConnection(null);
        } else if (selectedIds.length > 0) {
          engine.clearSelection();
          setSelectedConnectionIds([]);
        } else {
          engine.setActiveTool('select');
        }
      } else if (e.key === 'Escape') {
        if (isPresentation) setIsPresentation(false);
      } else if (e.key === 'g' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        engine.groupSelected();
      } else if (!e.ctrlKey && !e.metaKey) {
        if (readOnly && (e.key === 'f' || e.key === 'F')) {
          setIsPresentation((v) => !v);
          return;
        }
        switch (e.key.toLowerCase()) {
          case 'v': engine.setActiveTool('select'); break;
          case 'h': engine.setActiveTool('pan'); break;
          case 'z': engine.setActiveTool('zoom'); break;
          case 'p': engine.setActiveTool('pen'); break;
          case 'r': engine.setActiveTool('rectangle'); break;
          case 'c': engine.setActiveTool('circle'); break;
          case 't': engine.setActiveTool('text'); break;
          case 'l': engine.setActiveTool('connector'); break;
          case 'a': engine.setActiveTool('arrow'); break;
          case 'n': engine.setActiveTool('sticky-note'); break;
          case 'f': engine.setActiveTool('frame'); break;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        spaceHeld.current = false;
        engine.setActiveTool(prevTool.current);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, selectedIds, selectedConnectionIds, activeTool, editingObjectId, contextMenu, draftConnection]);

  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null);
    if (contextMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [contextMenu]);

  const defaultTextForTool = (tool: ToolType, objType: CanvasObjectType): string => {
    switch (tool) {
      case 'text': return '';
      case 'header': return 'Product Delivery Roadmap';
      case 'phase': return 'New Phase';
      case 'metric': return 'Key Metrics';
      case 'progress': return 'Progress';
      case 'team': return 'Team';
      case 'task': return 'New Task';
      case 'milestone': return 'Milestone';
      case 'release': return 'Release';
      case 'goal': return 'Goal';
      case 'project': return 'Project';
      case 'date': return 'Date';
      case 'person': return 'Person';
      case 'image': return 'Image';
      case 'link': return 'Link';
      case 'file': return 'File';
      case 'sticky-note': return '';
      default: return objType === 'shape' ? '' : objType;
    }
  };

  const defaultLiveDataForTool = (tool: ToolType): Record<string, unknown> | undefined => {
    switch (tool) {
      case 'task': return { status: 'planned', progress: 0, displayMode: 'detailed', theme: 'blue', show: { key: true, status: true, assignee: true, dates: true, progress: true, priority: true } };
      case 'header': return { description: 'From idea to launch — building together.', icon: '🚀' };
      case 'phase': return { start: new Date().toISOString(), end: new Date(Date.now() + 30 * 86400000).toISOString(), order: objects.filter((o) => o.type === 'phase').length + 1 };
      case 'metric': return { metric: 'tasks', value: 0 };
      case 'progress': return { source: 'manual', value: 0 };
      case 'team': return { members: [], count: 0 };
      case 'release': return { version: 'v1.0', date: new Date().toISOString() };
      case 'milestone': return { date: new Date().toISOString() };
      case 'date': return { date: new Date().toISOString() };
      default: return undefined;
    }
  };

  const getDefaultSizeAndStyle = (tool: ToolType) => {
    const base = { fill: '#ffffff', stroke: '#94a3b8', strokeWidth: 1.5, borderRadius: 8, textColor: '#1e293b', fontSize: 14, textAlign: 'center' as const };
    switch (tool) {
      case 'rectangle':
      case 'process': return { width: 200, height: 100, style: base };
      case 'rounded-rectangle': return { width: 200, height: 80, style: base };
      case 'circle': return { width: 100, height: 100, style: base };
      case 'ellipse': return { width: 160, height: 90, style: base };
      case 'triangle': return { width: 120, height: 120, style: base };
      case 'diamond':
      case 'decision': return { width: 140, height: 120, style: base };
      case 'data': return { width: 160, height: 100, style: base };
      case 'document': return { width: 160, height: 110, style: base };
      case 'database': return { width: 160, height: 110, style: base };
      case 'terminator': return { width: 180, height: 70, style: base };
      case 'hexagon': return { width: 120, height: 120, style: base };
      case 'star': return { width: 100, height: 100, style: base };
      case 'line': return { width: 160, height: 20, style: { ...base, fill: 'transparent' } };
      case 'arrow': return { width: 160, height: 20, style: { ...base, fill: 'transparent' } };
      case 'pen': return { width: 200, height: 120, style: { ...base, fill: 'transparent', stroke: '#1e293b', strokeWidth: 2 } };
      case 'text': return { width: 200, height: 40, style: { ...base, fill: 'transparent', stroke: 'transparent' } };
      case 'sticky-note': return { width: 180, height: 140, style: { fill: '#fef9c3', stroke: '#fde68a', strokeWidth: 1 } };
      case 'frame': return { width: 400, height: 300, style: { fill: 'transparent', stroke: '#cbd5e1', strokeWidth: 2 } };
      case 'section': return { width: 480, height: 320, style: { fill: 'transparent', stroke: '#a5b4fc', strokeWidth: 2 } };
      case 'image': return { width: 220, height: 150, style: { fill: '#f8fafc', stroke: '#e2e8f0', strokeWidth: 1 } };
      case 'link': return { width: 220, height: 56, style: { fill: '#eff6ff', stroke: '#bfdbfe', strokeWidth: 1 } };
      case 'file': return { width: 220, height: 60, style: { fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1 } };
      case 'task': return { width: 260, height: 120, style: { fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1, accentColor: '#2563EB' } };
      case 'milestone': return { width: 200, height: 64, style: { fill: '#1e293b', stroke: '#475569', strokeWidth: 1 } };
      case 'goal': return { width: 220, height: 80, style: { fill: '#eef2ff', stroke: '#a5b4fc', strokeWidth: 1.5 } };
      case 'project': return { width: 240, height: 120, style: { fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1 } };
      case 'release': return { width: 220, height: 64, style: { fill: '#0f172a', stroke: '#334155', strokeWidth: 1 } };
      case 'date': return { width: 150, height: 60, style: { fill: '#0f172a', stroke: '#334155', strokeWidth: 1 } };
      case 'person': return { width: 140, height: 150, style: { fill: '#f8fafc', stroke: '#e2e8f0', strokeWidth: 1 } };
      case 'team': return { width: 240, height: 130, style: { fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1 } };
      case 'metric': return { width: 220, height: 120, style: { fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1 } };
      case 'progress': return { width: 240, height: 110, style: { fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1, accentColor: '#2563EB' } };
      case 'header': return { width: 460, height: 90, style: { ...base, fill: 'transparent', stroke: 'transparent', fontSize: 22, textColor: '#0f172a' } };
      case 'phase': return { width: 320, height: 84, style: { fill: '#DBEAFE', stroke: '#93C5FD', strokeWidth: 1.5, borderRadius: 12 } };
      default: return { width: 100, height: 100, style: base };
    }
  };

  const getObjectTypeFromTool = (tool: ToolType): CanvasObjectType => {
    switch (tool) {
      case 'rectangle':
      case 'rounded-rectangle':
      case 'circle':
      case 'ellipse':
      case 'triangle':
      case 'diamond':
      case 'hexagon':
      case 'star':
      case 'process':
      case 'decision':
      case 'data':
      case 'document':
      case 'database':
      case 'terminator': return 'shape';
      case 'pen': return 'pen';
      case 'line': return 'line';
      case 'arrow': return 'arrow';
      case 'image': return 'image';
      case 'link': return 'link';
      case 'file': return 'file';
      case 'section': return 'section';
      case 'text': return 'text';
      case 'sticky-note': return 'sticky-note';
      case 'frame': return 'frame';
      case 'task':
      case 'milestone':
      case 'goal':
      case 'project':
      case 'release':
      case 'date':
      case 'person':
      case 'team':
      case 'metric':
      case 'progress':
      case 'header':
      case 'phase': return tool;
      default: return 'shape';
    }
  };

  const handleResizeStart = useCallback(
    (e: React.MouseEvent, obj: CanvasObject, handleIndex: number) => {
      if (e.button !== 0 || obj.locked) return;
      if (!canvasContainerRef.current) return;
      const rect = canvasContainerRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left - viewport.x) / viewport.zoom;
      const y = (e.clientY - rect.top - viewport.y) / viewport.zoom;
      resizeRef.current = {
        objectId: obj.id,
        handleIndex,
        startX: x,
        startY: y,
        orig: { x: obj.x, y: obj.y, width: obj.width, height: obj.height },
      };
    },
    [viewport]
  );

  const findObjectAt = (x: number, y: number): CanvasObject | undefined => {
    return [...objects].reverse().find((obj) => !obj.hidden && x >= obj.x && x <= obj.x + obj.width && y >= obj.y && y <= obj.y + obj.height);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 2) return;
    if (readOnly) {
      isPanning.current = true;
      panStart.current = { x: e.clientX, y: e.clientY };
      return;
    }
    const target = e.target as HTMLElement;
    // Resize handle?
    const resizeHandle = target.closest('[data-resize-handle]') as HTMLElement | null;
    if (resizeHandle && selectedIds.length === 1) {
      const objectId = selectedIds[0];
      const obj = objects.find((o) => o.id === objectId);
      if (obj && !obj.locked) {
        const { x, y } = screenToCanvas(e);
        resizeRef.current = {
          objectId,
          handleIndex: Number(resizeHandle.getAttribute('data-resize-handle')),
          startX: x,
          startY: y,
          orig: { x: obj.x, y: obj.y, width: obj.width, height: obj.height },
        };
        e.stopPropagation();
        return;
      }
    }

    const isMiddleClick = e.button === 1;
    if (activeTool === 'pan' || isMiddleClick || spaceHeld.current) {
      isPanning.current = true;
      panStart.current = { x: e.clientX, y: e.clientY };
      document.body.style.cursor = 'grabbing';
      return;
    }

    const { x, y } = screenToCanvas(e);

    if (activeTool === 'zoom') {
      const factor = e.altKey ? 0.8 : 1.25;
      const rect = canvasContainerRef.current?.getBoundingClientRect();
      if (rect) {
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const newZoom = Math.min(Math.max(viewport.zoom * factor, 0.1), 5);
        const dx = (mouseX - viewport.x) * (1 - newZoom / viewport.zoom);
        const dy = (mouseY - viewport.y) * (1 - newZoom / viewport.zoom);
        engine.setViewport({ x: viewport.x + dx, y: viewport.y + dy, zoom: newZoom });
      }
      return;
    }

    if (activeTool === 'group') {
      engine.groupSelected();
      engine.setActiveTool('select');
      return;
    }

    if (activeTool === 'select') {
      setSelectionBox({ x1: x, y1: y, x2: x, y2: y });
    } else if (activeTool === 'connector') {
      // start empty drag — actual connection starts from anchor points
      setSelectionBox(null);
    } else if (activeTool === 'pen') {
      drawingShape.current = true;
      drawStart.current = { x, y };
      penPoints.current = [{ x, y }];
      setDrawEnd({ x, y });
    } else {
      drawingShape.current = true;
      drawStart.current = { x, y };
      setDrawEnd({ x, y });

      if (['text', 'sticky-note', 'task', 'milestone', 'goal', 'project', 'release', 'date', 'person', 'team', 'metric', 'progress', 'header', 'phase', 'image', 'link', 'file'].includes(activeTool)) {
        const { width, height, style } = getDefaultSizeAndStyle(activeTool);
        const objType = getObjectTypeFromTool(activeTool);
        const snapped = snapToGrid ? { x: Math.round(x / grid.size) * grid.size, y: Math.round(y / grid.size) * grid.size } : { x, y };
        const defaultLive = defaultLiveDataForTool(activeTool);
        const defaultText = defaultTextForTool(activeTool, objType);
        const newId = engine.addObject({
          type: objType,
          x: snapped.x - width / 2,
          y: snapped.y - height / 2,
          width,
          height,
          rotation: 0,
          zIndex: objects.length,
          locked: false,
          hidden: false,
          style,
          text: defaultText,
          shapeKind: objType === 'shape' ? (activeTool as ShapeKind) : undefined,
          ...(defaultLive ? { liveData: defaultLive } : {}),
        });
        drawingShape.current = false;
        setDrawEnd(null);
        engine.setActiveTool('select');
        engine.selectObject(newId);
        if (activeTool === 'text') {
          setEditingObjectId(newId);
          setEditingText('');
        }
        if (activeTool === 'task' && (projectTasks !== undefined || onCreateTask || onLinkTask)) {
          setTaskModalObjectId(newId);
        }
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning.current) {
      const dx = e.clientX - panStart.current.x;
      const dy = e.clientY - panStart.current.y;
      engine.setViewport({ x: viewport.x + dx, y: viewport.y + dy, zoom: viewport.zoom });
      panStart.current = { x: e.clientX, y: e.clientY };
      return;
    }

    const { x, y } = screenToCanvas(e);

    if (resizeRef.current) {
      const r = resizeRef.current;
      const dx = x - r.startX;
      const dy = y - r.startY;
      let { x: nx, y: ny, width: nw, height: nh } = r.orig;
      switch (r.handleIndex) {
        case 0: nx = r.orig.x + dx; ny = r.orig.y + dy; nw = r.orig.width - dx; nh = r.orig.height - dy; break;
        case 1: ny = r.orig.y + dy; nh = r.orig.height - dy; break;
        case 2: ny = r.orig.y + dy; nw = r.orig.width + dx; nh = r.orig.height - dy; break;
        case 3: nw = r.orig.width + dx; break;
        case 4: nw = r.orig.width + dx; nh = r.orig.height + dy; break;
        case 5: nh = r.orig.height + dy; break;
        case 6: nx = r.orig.x + dx; nw = r.orig.width - dx; nh = r.orig.height + dy; break;
        case 7: nx = r.orig.x + dx; nw = r.orig.width - dx; break;
      }
      engine.updateObject(r.objectId, {
        x: nx,
        y: ny,
        width: Math.max(20, nw),
        height: Math.max(20, nh),
      });
      return;
    }

    if (selectionBox) {
      setSelectionBox((prev) => (prev ? { ...prev, x2: x, y2: y } : null));
    }

    if (drawingShape.current) {
      setDrawEnd({ x, y });
      if (activeTool === 'pen') {
        const last = penPoints.current[penPoints.current.length - 1];
        if (!last || Math.hypot(x - last.x, y - last.y) > 2) {
          penPoints.current = [...penPoints.current, { x, y }];
        }
      }
    }

    if (isDragging.current) {
      const dx = x - dragStartPos.current.x;
      const dy = y - dragStartPos.current.y;
      const snap = snapToGrid ? grid.size : 1;
      for (const obj of objects) {
        if (selectedIds.includes(obj.id) && dragObjectStartPositions.current[obj.id]) {
          const start = dragObjectStartPositions.current[obj.id];
          const newX = Math.round((start.x + dx) / snap) * snap;
          const newY = Math.round((start.y + dy) / snap) * snap;
          engine.updateObject(obj.id, { x: newX, y: newY });
        }
      }
    }

    if (draftConnection) {
      setDraftConnection((prev) => (prev ? { ...prev, toX: x, toY: y } : null));
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (isPanning.current) {
      isPanning.current = false;
      document.body.style.cursor = '';
    }

    if (resizeRef.current) {
      resizeRef.current = null;
      return;
    }

    if (selectionBox) {
      const minX = Math.min(selectionBox.x1, selectionBox.x2);
      const maxX = Math.max(selectionBox.x1, selectionBox.x2);
      const minY = Math.min(selectionBox.y1, selectionBox.y2);
      const maxY = Math.max(selectionBox.y1, selectionBox.y2);
      const moved = Math.abs(selectionBox.x2 - selectionBox.x1) + Math.abs(selectionBox.y2 - selectionBox.y1);
      if (moved > 4) {
        const toSelect = objects
          .filter((obj) => !obj.hidden && obj.x < maxX && obj.x + obj.width > minX && obj.y < maxY && obj.y + obj.height > minY)
          .map((o) => o.id);
        if (!e.shiftKey) {
          engine.selectObjects(toSelect);
        } else {
          engine.selectObjects(Array.from(new Set([...selectedIds, ...toSelect])));
        }
        setSelectedConnectionIds([]);
      } else {
        // Click on empty canvas clears selection
        if (!e.shiftKey) {
          engine.clearSelection();
          setSelectedConnectionIds([]);
        }
      }
      setSelectionBox(null);
    }

    if (drawingShape.current && drawEnd) {
      drawingShape.current = false;
      // Pen: freehand stroke from accumulated points
      if (activeTool === 'pen') {
        const pts = penPoints.current;
        penPoints.current = [];
        if (pts.length > 1) {
          const xs = pts.map((p) => p.x);
          const ys = pts.map((p) => p.y);
          const minX = Math.min(...xs);
          const minY = Math.min(...ys);
          const maxX = Math.max(...xs);
          const maxY = Math.max(...ys);
          const { style } = getDefaultSizeAndStyle('pen');
          const newId = engine.addObject({
            type: 'pen',
            x: minX,
            y: minY,
            width: Math.max(10, maxX - minX),
            height: Math.max(10, maxY - minY),
            rotation: 0,
            zIndex: objects.length,
            locked: false,
            hidden: false,
            style,
            text: '',
            points: pts,
          });
          engine.setActiveTool('select');
          engine.selectObject(newId);
        }
        setDrawEnd(null);
        return;
      }
      const x = Math.min(drawStart.current.x, drawEnd.x);
      const y = Math.min(drawStart.current.y, drawEnd.y);
      const width = Math.max(10, Math.abs(drawEnd.x - drawStart.current.x));
      const height = Math.max(10, Math.abs(drawEnd.y - drawStart.current.y));
      // Skip tiny drags for drag-to-create tools (click already created fixed-size objects)
      if (width < 5 && height < 5) {
        setDrawEnd(null);
        return;
      }
      const objType = getObjectTypeFromTool(activeTool);
      // click-created types already handled on mouse-down; only create drag types here
      if (['text', 'sticky-note', 'task', 'milestone', 'goal', 'project', 'release', 'date', 'person', 'team', 'metric', 'progress', 'header', 'phase', 'image', 'link', 'file'].includes(activeTool)) {
        setDrawEnd(null);
        return;
      }
      const { style } = getDefaultSizeAndStyle(activeTool);
      const newId = engine.addObject({
        type: objType,
        x,
        y,
        width,
        height,
        rotation: 0,
        zIndex: objects.length,
        locked: false,
        hidden: false,
        style,
        text: '',
        shapeKind: objType === 'shape' ? (activeTool as ShapeKind) : undefined,
      });
      setDrawEnd(null);
      engine.setActiveTool('select');
      engine.selectObject(newId);
    }

    if (isDragging.current) {
      isDragging.current = false;
    }

    if (draftConnection) {
      const { x, y } = screenToCanvas(e);
      const target = findObjectAt(x, y);
      if (target && target.id !== draftConnection.fromObjectId) {
        const sourceObj = objects.find((o) => o.id === draftConnection.fromObjectId);
        const isBothTasks =
          Boolean(sourceObj && (sourceObj.type === 'task' || sourceObj.linkedTaskId)) &&
          Boolean(target && (target.type === 'task' || target.linkedTaskId));
        const semanticType = isBothTasks ? 'blocks' : undefined;
        const newConn: Omit<CanvasConnection, 'id'> = {
          sourceObjectId: draftConnection.fromObjectId,
          sourceAnchor: draftConnection.fromAnchor,
          targetObjectId: target.id,
          targetAnchor: 'left',
          connectorType: 'elbow',
          startArrow: 'none',
          endArrow: 'arrow',
          semanticType,
          style: {
            stroke: isBothTasks ? '#EF4444' : '#94a3b8',
            strokeWidth: isBothTasks ? 2 : 1.5,
            strokeDash: isBothTasks ? 'dashed' : 'solid',
          },
        };
        const newConnId = engine.addConnection(newConn);
        if (isBothTasks && onConnectionSemanticChange) {
          onConnectionSemanticChange({ ...newConn, id: newConnId });
        }
      }
      setDraftConnection(null);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const rect = canvasContainerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const newZoom = Math.min(Math.max(viewport.zoom * zoomFactor, 0.1), 5);
      const dx = (mouseX - viewport.x) * (1 - newZoom / viewport.zoom);
      const dy = (mouseY - viewport.y) * (1 - newZoom / viewport.zoom);
      engine.setViewport({ x: viewport.x + dx, y: viewport.y + dy, zoom: newZoom });
    } else {
      engine.setViewport({ x: viewport.x - e.deltaX, y: viewport.y - e.deltaY, zoom: viewport.zoom });
    }
  };

  const handleCanvasContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const { x, y } = screenToCanvas(e);
    const clickedObj = findObjectAt(x, y);
    if (clickedObj) {
      if (!selectedIds.includes(clickedObj.id)) {
        engine.selectObject(clickedObj.id);
      }
      setContextMenu({ x: e.clientX, y: e.clientY, objectId: clickedObj.id });
    } else {
      setContextMenu(null);
    }
  };

  const handleObjectMouseDown = (e: React.MouseEvent, obj: CanvasObject) => {
    if (e.button !== 0 || spaceHeld.current || activeTool === 'pan') return;
    if (obj.locked) return;
    if (activeTool === 'select') {
      e.stopPropagation();
      if (!selectedIds.includes(obj.id)) {
        if (e.shiftKey) {
          engine.selectObject(obj.id, true);
        } else {
          engine.selectObject(obj.id);
        }
      }
      isDragging.current = true;
      const { x, y } = screenToCanvas(e);
      dragStartPos.current = { x, y };
      const starts: Record<string, { x: number; y: number }> = {};
      for (const o of objects) {
        if (selectedIds.includes(o.id) || o.id === obj.id) {
          starts[o.id] = { x: o.x, y: o.y };
        }
      }
      dragObjectStartPositions.current = starts;
      setSelectionBox(null);
    }
  };

  const handleObjectDoubleClick = (_e: React.MouseEvent, obj: CanvasObject) => {
    if (obj.type === 'image') {
      const current = ((obj.liveData as Record<string, unknown> | undefined)?.src as string) ?? '';
      const next = window.prompt('Image URL (https://…)', current);
      if (next !== null) {
        engine.updateObject(obj.id, { liveData: { ...(obj.liveData ?? {}), src: next }, text: obj.text || 'Image' });
      }
      return;
    }
    if (obj.type === 'link') {
      const current = ((obj.liveData as Record<string, unknown> | undefined)?.url as string) ?? '';
      const next = window.prompt('Link URL (https://…)', current || 'https://');
      if (next !== null) {
        engine.updateObject(obj.id, { liveData: { ...(obj.liveData ?? {}), url: next } });
      }
      setEditingObjectId(obj.id);
      setEditingText(obj.text || '');
      return;
    }
    if (obj.type === 'file') {
      const next = window.prompt('File name', obj.text || 'File');
      if (next !== null) {
        engine.updateObject(obj.id, { text: next });
      }
      return;
    }
    if (obj.type === 'task' || obj.linkedTaskId) {
      const taskId = (obj.linkedTaskId || (obj.liveData as any)?.taskId || (obj.liveData as any)?.id) as string | undefined;
      if (taskId && onOpenTask) {
        onOpenTask(taskId);
        return;
      }
      if (!taskId) {
        setTaskModalObjectId(obj.id);
        return;
      }
    }
    setEditingObjectId(obj.id);
    setEditingText(obj.text || '');
  };

  const handleObjectContextMenu = (e: React.MouseEvent, obj: CanvasObject) => {
    e.preventDefault();
    e.stopPropagation();
    if (!selectedIds.includes(obj.id)) {
      engine.selectObject(obj.id);
    }
    setContextMenu({ x: e.clientX, y: e.clientY, objectId: obj.id });
  };

  const handleConnectionPointMouseDown = (_e: React.MouseEvent, obj: CanvasObject, anchor: AnchorPoint) => {
    const { x, y } = screenToCanvas(_e as unknown as React.MouseEvent);
    setDraftConnection({ fromObjectId: obj.id, fromAnchor: anchor, toX: x, toY: y });
  };

  const handleConnectionClick = (conn: CanvasConnection) => {
    setSelectedConnectionIds([conn.id]);
    engine.clearSelection();
  };

  const handleInlineTextSave = () => {
    if (editingObjectId) {
      engine.updateObject(editingObjectId, { text: editingText });
      setEditingObjectId(null);
    }
  };

  const gridBg = grid.enabled
    ? {
        backgroundImage: 'radial-gradient(circle, #cbd5e1 1px, transparent 1px)',
        backgroundSize: `${grid.size * viewport.zoom}px ${grid.size * viewport.zoom}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
      }
    : {};

  const getCursor = () => {
    if (spaceHeld.current || activeTool === 'pan') return isPanning.current ? 'grabbing' : 'grab';
    if (activeTool === 'zoom') return 'zoom-in';
    if (activeTool === 'pen') return 'crosshair';
    if (['rectangle', 'rounded-rectangle', 'circle', 'ellipse', 'triangle', 'diamond', 'hexagon', 'star', 'process', 'decision', 'data', 'document', 'database', 'terminator', 'line', 'arrow', 'frame', 'section'].includes(activeTool)) return 'crosshair';
    if (activeTool === 'connector') return 'crosshair';
    if (activeTool === 'text') return 'text';
    return 'default';
  };

  const selectedObjects = objects.filter((o) => selectedIds.includes(o.id));
  const selectedConnections = connections.filter((c) => selectedConnectionIds.includes(c.id));

  const renderEmptyState = () => {
    if (objects.length > 0) return null;
    return (
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ zIndex: 10 }}>
        <div className="bg-white/80 dark:bg-zinc-900/80 backdrop-blur-sm p-8 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-sm text-center flex flex-col items-center max-w-md pointer-events-auto">
          <div className="w-16 h-16 bg-blue-50 dark:bg-blue-500/15 rounded-2xl flex items-center justify-center text-blue-600 dark:text-blue-300 mb-6">
            <Layers className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-semibold text-slate-900 mb-2">Your canvas is empty</h2>
          <p className="text-slate-500 mb-8">Choose a tool from the left to start building your roadmap</p>
          <div className="flex gap-3 w-full justify-center">
            <button onClick={() => engine.setActiveTool('rectangle')} className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg text-sm font-medium hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors">
              <Plus className="w-4 h-4" /> Add Shape
            </button>
            <button onClick={() => engine.setActiveTool('task')} className="flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 text-blue-700 dark:bg-blue-500/20 dark:border-blue-500/40 dark:text-blue-200 rounded-lg text-sm font-medium hover:bg-blue-100 dark:hover:bg-blue-500/30 transition-colors">
              <Plus className="w-4 h-4" /> Add Task
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 text-slate-900 overflow-hidden">
      {!isPresentation && (
        <div className="h-12 border-b border-slate-200 bg-white flex items-center justify-between px-4 shrink-0 shadow-sm z-20 relative">
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0"><Logo size="xs" /></div>
            <div className="w-px h-5 bg-slate-200 shrink-0" />
            <nav className="hidden md:flex items-center gap-1 text-xs text-slate-400 shrink-0" aria-label="Breadcrumb">
              <span>Roadmaps</span>
              <span>›</span>
            </nav>
            {isEditingName && !readOnly ? (
              <input
                autoFocus
                className="text-sm font-semibold border-b border-blue-500 outline-none bg-transparent min-w-0"
                value={roadmapName}
                onChange={(e) => { setRoadmapName(e.target.value); onRoadmapMeta?.({ name: e.target.value }); }}
                onBlur={() => setIsEditingName(false)}
                onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
              />
            ) : (
              <button
                type="button"
                className={`text-sm font-semibold truncate px-2 py-1 rounded transition-colors max-w-[320px] ${
                  readOnly ? 'cursor-default' : 'hover:bg-slate-100'
                }`}
                onClick={() => { if (!readOnly) setIsEditingName(true); }}
                title={readOnly ? roadmapName : 'Rename roadmap'}
              >
                {roadmapName}
              </button>
            )}
            {readOnly && (
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-200">
                <Eye className="w-3 h-3" />
                <span>View-Only</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {readOnly ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsPresentation(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold transition"
                  title="Presentation Mode (F)"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Presentation</span>
                </button>
                <button
                  onClick={() => setShowExportDialog(true)}
                  className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 px-3 py-1.5 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <Download className="w-4 h-4" /> <span className="hidden sm:inline">Export</span> <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
                {onClose && (
                  <button onClick={onClose} className="text-slate-500 hover:text-red-600 p-1.5 hover:bg-red-50 rounded-md transition-colors" aria-label="Close canvas">
                    <X className="w-5 h-5" />
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={handleManualSave}
                    disabled={saveStatus === 'saving'}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-70 text-white rounded-lg text-xs font-semibold shadow-sm transition"
                    title="Save canvas now"
                  >
                    {saveStatus === 'saving' ? (
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">{saveStatus === 'saving' ? 'Saving…' : 'Save'}</span>
                  </button>
                  {savePopup && (
                    <SavePopup status={savePopup} onRetry={onRetrySave} onDismiss={() => setSavePopup(null)} />
                  )}
                </div>
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer select-none" title="Enable or disable automatic saving">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoSave}
                    aria-label="Auto-save"
                    onClick={() => setAutoSave((v) => !v)}
                    className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 ${
                      autoSave ? 'bg-primary' : 'bg-slate-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                        autoSave ? 'translate-x-4' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                  Auto-save
                </label>
                <div className="w-px h-5 bg-slate-200 mx-1" />
                <button
                  type="button"
                  onClick={() => setIsPresentation(true)}
                  className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 px-3 py-1.5 hover:bg-slate-100 rounded-lg transition-colors"
                  title="Presentation Mode (F)"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Present</span>
                </button>
                <button onClick={onShare} className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 px-3 py-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                  <Share2 className="w-4 h-4" /> <span className="hidden sm:inline">Share</span>
                </button>
                <button onClick={() => setShowExportDialog(true)} className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 px-3 py-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                  <Download className="w-4 h-4" /> <span className="hidden sm:inline">Export</span> <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
                <button onClick={onVersionHistory} className="text-slate-500 hover:text-slate-900 p-1.5 hover:bg-slate-100 rounded-md transition-colors" title="Version History">
                  <History className="w-4 h-4" />
                </button>
                <div className="w-px h-5 bg-slate-200 mx-1" />
                {onClose && (
                  <button onClick={onClose} className="text-slate-500 hover:text-red-600 p-1.5 hover:bg-red-50 rounded-md transition-colors" aria-label="Close canvas">
                    <X className="w-5 h-5" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden relative">
        {!readOnly && !isPresentation && (
          showTools ? (
            <CanvasToolPanel
              activeTool={activeTool}
              onToolSelect={engine.setActiveTool}
              onGroupAction={() => engine.groupSelected()}
              onClose={() => setShowTools(false)}
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowTools(true)}
              className="absolute left-3 top-3 z-30 flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-xl shadow-sm text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition"
            >
              <Layers className="w-4 h-4" /> Tools
            </button>
          )
        )}

        <div
          ref={canvasContainerRef}
          className="flex-1 relative overflow-hidden bg-slate-50 outline-none"
          style={{ cursor: getCursor() }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
          onContextMenu={handleCanvasContextMenu}
          tabIndex={0}
        >
          {renderEmptyState()}

          <div
            className="absolute origin-top-left will-change-transform"
            style={{ width: 4000, height: 4000, transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`, ...gridBg }}
          >
            {objects.filter((o) => o.type === 'frame' || o.type === 'section').map((obj, i) => (
              <CanvasObjectRenderer
                key={`frame-${obj.id}-${i}`}
                obj={obj}
                isSelected={selectedIds.includes(obj.id)}
                zoom={viewport.zoom}
                onMouseDown={handleObjectMouseDown}
                onDoubleClick={handleObjectDoubleClick}
                onContextMenu={handleObjectContextMenu}
                onConnectionPointMouseDown={handleConnectionPointMouseDown}
                onResizeStart={handleResizeStart}
                showConnectionPoints={activeTool === 'connector'}
                onOpenTask={onOpenTask}
              />
            ))}

            <CanvasConnectors
              connections={connections}
              objects={objects}
              selectedIds={selectedConnectionIds}
              zoom={viewport.zoom}
              draftConnection={draftConnection}
              onConnectionClick={handleConnectionClick}
            />

            {[...objects].filter((o) => o.type !== 'frame' && o.type !== 'section').sort((a, b) => a.zIndex - b.zIndex).map((obj, i) => (
              <CanvasObjectRenderer
                key={`obj-${obj.id}-${i}`}
                obj={obj}
                isSelected={selectedIds.includes(obj.id)}
                zoom={viewport.zoom}
                onMouseDown={handleObjectMouseDown}
                onDoubleClick={handleObjectDoubleClick}
                onContextMenu={handleObjectContextMenu}
                onConnectionPointMouseDown={handleConnectionPointMouseDown}
                onResizeStart={handleResizeStart}
                showConnectionPoints={activeTool === 'connector'}
                onOpenTask={onOpenTask}
              />
            ))}

            {editingObjectId && (() => {
              const obj = objects.find((o) => o.id === editingObjectId);
              if (!obj) return null;
              return (
                <textarea
                  autoFocus
                  className="absolute z-50 bg-white/90 dark:bg-zinc-900/90 outline-none resize-none m-0 p-2 border border-blue-400 rounded"
                  style={{
                    left: obj.x,
                    top: obj.y,
                    width: obj.width,
                    height: obj.height,
                    color: obj.style?.textColor || '#000',
                    fontSize: obj.style?.fontSize || 14,
                    textAlign: (obj.style?.textAlign as 'left' | 'center' | 'right') || 'center',
                    fontFamily: 'inherit',
                  }}
                  value={editingText}
                  onChange={(e) => setEditingText(e.target.value)}
                  onBlur={handleInlineTextSave}
                  onMouseDown={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleInlineTextSave();
                    }
                    e.stopPropagation();
                  }}
                />
              );
            })()}

            {drawingShape.current && drawEnd && (
              <div
                className="absolute border-2 border-blue-500 border-dashed bg-blue-500/10 pointer-events-none"
                style={{
                  left: Math.min(drawStart.current.x, drawEnd.x),
                  top: Math.min(drawStart.current.y, drawEnd.y),
                  width: Math.abs(drawEnd.x - drawStart.current.x),
                  height: Math.abs(drawEnd.y - drawStart.current.y),
                  borderRadius: activeTool === 'circle' ? '50%' : 4,
                }}
              />
            )}

            {selectionBox && (
              <div
                className="absolute border border-blue-500 bg-blue-500/10 pointer-events-none"
                style={{
                  left: Math.min(selectionBox.x1, selectionBox.x2),
                  top: Math.min(selectionBox.y1, selectionBox.y2),
                  width: Math.abs(selectionBox.x2 - selectionBox.x1),
                  height: Math.abs(selectionBox.y2 - selectionBox.y1),
                }}
              />
            )}
          </div>

          {!isPresentation && (
            <div className="absolute bottom-4 right-4 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-sm border border-slate-200 dark:border-zinc-800 rounded-xl shadow-lg overflow-hidden pointer-events-auto" style={{ width: 160, height: 90 }}>
              <div
                className="w-full h-full relative cursor-pointer"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const mapX = (e.clientX - rect.left) / 160;
                  const mapY = (e.clientY - rect.top) / 90;
                  engine.setViewport({ x: -(mapX * 4000) + 80, y: -(mapY * 4000) + 45, zoom: viewport.zoom });
                }}
              >
                {objects.map((obj) => (
                  <div key={obj.id} className="absolute bg-slate-400 dark:bg-zinc-500 rounded-sm" style={{ left: `${(obj.x / 4000) * 100}%`, top: `${(obj.y / 4000) * 100}%`, width: `${Math.max(1, (obj.width / 4000) * 100)}%`, height: `${Math.max(2, (obj.height / 4000) * 100)}%` }} />
                ))}
              </div>
            </div>
          )}

          {isPresentation && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2 bg-slate-900/90 text-white backdrop-blur-md rounded-2xl shadow-2xl border border-slate-700/60 pointer-events-auto animate-in fade-in duration-200">
              <div className="flex items-center gap-2 pr-2 border-r border-slate-700">
                <span className="text-xs font-semibold text-slate-200 max-w-[200px] truncate">{roadmapName}</span>
                <span className="text-[10px] uppercase tracking-wider font-bold text-indigo-300 bg-indigo-500/20 px-2 py-0.5 rounded-full">Presentation</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => engine.zoomOut()}
                  className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-medium text-slate-300 w-12 text-center select-none">{Math.round(viewport.zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => engine.zoomIn()}
                  className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const el = canvasContainerRef.current;
                    engine.zoomToFit(el?.clientWidth ?? 800, el?.clientHeight ?? 600);
                  }}
                  className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition"
                  title="Fit to Screen"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>
              <div className="w-px h-4 bg-slate-700 mx-1" />
              <button
                type="button"
                onClick={() => setIsPresentation(false)}
                className="flex items-center gap-1.5 px-3 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-medium transition"
                title="Exit presentation (Esc)"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit (Esc)</span>
              </button>
            </div>
          )}

          {contextMenu && !readOnly && !isPresentation && (
            <div
              className="fixed bg-white border border-slate-200 rounded-lg shadow-xl py-1 min-w-[180px] text-sm z-[60]"
              style={{ left: contextMenu.x, top: contextMenu.y }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { setEditingObjectId(contextMenu.objectId); setEditingText(objects.find((o) => o.id === contextMenu.objectId)?.text || ''); setContextMenu(null); }}>Edit text</button>
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { engine.duplicateSelected(); setContextMenu(null); }}>Duplicate</button>
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { engine.bringToFront(contextMenu.objectId); setContextMenu(null); }}>Bring to front</button>
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { engine.sendToBack(contextMenu.objectId); setContextMenu(null); }}>Send to back</button>
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { const o = objects.find((x) => x.id === contextMenu.objectId); if (o) engine.lockObject(o.id, !o.locked); setContextMenu(null); }}>Lock / unlock</button>
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { engine.groupSelected(); setContextMenu(null); }}>Group selected</button>
              <div className="h-px bg-slate-200 my-1" />
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50 text-blue-600" onClick={() => { setTaskModalObjectId(contextMenu.objectId); setContextMenu(null); }}>Link / Create Task</button>
              {onConvertToTask && (
                <button className="w-full text-left px-4 py-2 hover:bg-slate-50 text-slate-600" onClick={() => { onConvertToTask(contextMenu.objectId); setContextMenu(null); }}>Convert to Task (quick)</button>
              )}
              <div className="h-px bg-slate-200 my-1" />
              <button className="w-full text-left px-4 py-2 hover:bg-red-50 text-red-600" onClick={() => { engine.deleteSelected(); setContextMenu(null); }}>Delete</button>
            </div>
          )}
        </div>

        {!readOnly && !isPresentation && (selectedIds.length > 0 || selectedConnectionIds.length > 0) && (
          <CanvasPropertiesPanel
            selectedObjects={selectedObjects}
            selectedConnections={selectedConnections}
            onUpdateObject={(id, updates) => engine.updateObject(id, updates)}
            onUpdateConnection={(id, updates) => {
              engine.updateConnection(id, updates);
              if (updates.semanticType !== undefined && onConnectionSemanticChange) {
                const conn = connections.find((c) => c.id === id);
                if (conn) onConnectionSemanticChange({ ...conn, ...updates });
              }
            }}
            onDeleteObject={(id) => engine.deleteObject(id)}
            onDeleteConnection={(id) => {
              const conn = connections.find((c) => c.id === id);
              engine.deleteConnection(id);
              setSelectedConnectionIds((prev) => prev.filter((x) => x !== id));
              if (conn?.semanticType && onConnectionSemanticChange) {
                onConnectionSemanticChange({ ...conn, semanticType: '' });
              }
            }}
            onDuplicateObject={(id) => engine.duplicateObject(id)}
            onBringForward={(id) => engine.bringForward(id)}
            onSendBackward={(id) => engine.sendBackward(id)}
            onBringToFront={(id) => engine.bringToFront(id)}
            onSendToBack={(id) => engine.sendToBack(id)}
            onLockObject={(id, locked) => engine.lockObject(id, locked)}
            onHideObject={(id, hidden) => engine.hideObject(id, hidden)}
            onConvertToTask={(id) => setTaskModalObjectId(id)}
            roadmapName={roadmapName}
            roadmapDescription={roadmapDescription}
            onRoadmapMeta={onRoadmapMeta}
            gridEnabled={grid.enabled}
            snapEnabled={snapToGrid}
            onGridToggle={(v) => engine.setGrid(v)}
            onSnapToggle={(v) => engine.setSnapToGrid(v)}
            zoom={viewport.zoom}
            onZoomIn={() => engine.zoomIn()}
            onZoomOut={() => engine.zoomOut()}
            onZoomToFit={() => {
              const el = canvasContainerRef.current;
              engine.zoomToFit(el?.clientWidth ?? 800, el?.clientHeight ?? 600);
            }}
            onAlignSelected={(a) => engine.alignSelected(a)}
            onDistributeSelected={(d) => engine.distributeSelected(d)}
            allObjects={objects}
            onSelectObjects={(ids) => { engine.selectObjects(ids); setSelectedConnectionIds([]); }}
            projectMembers={projectMembers}
            onOpenTask={onOpenTask}
            onLinkTask={(id) => setTaskModalObjectId(id)}
          />
        )}
      </div>

      {!isPresentation && (
        <div className="h-10 bg-white border-t border-slate-200 flex items-center gap-3 px-4 shrink-0 z-20">
          <div className="flex items-center gap-1">
            <button className="p-1.5 hover:bg-slate-100 rounded text-slate-600" onClick={() => engine.zoomOut()}>
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-medium text-slate-600 w-12 text-center select-none">{Math.round(viewport.zoom * 100)}%</span>
            <button className="p-1.5 hover:bg-slate-100 rounded text-slate-600" onClick={() => engine.zoomIn()}>
              <ZoomIn className="w-4 h-4" />
            </button>
            <button className="p-1.5 hover:bg-slate-100 rounded text-slate-600 ml-1" title="Fit to screen" onClick={() => { const el = canvasContainerRef.current; engine.zoomToFit(el?.clientWidth ?? 800, el?.clientHeight ?? 600); }}>
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
          <div className="w-px h-4 bg-slate-200 mx-2" />
          <div className="flex items-center gap-1">
            <button className={`p-1.5 rounded transition-colors ${grid.enabled ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/20 dark:text-blue-200' : 'text-slate-600 hover:bg-slate-100'}`} title="Toggle Grid" onClick={() => engine.setGrid(!grid.enabled)}>
              <Grid className="w-4 h-4" />
            </button>
            <button className={`p-1.5 rounded transition-colors ${snapToGrid ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/20 dark:text-blue-200' : 'text-slate-600 hover:bg-slate-100'}`} title="Snap to Grid" onClick={() => engine.setSnapToGrid(!snapToGrid)}>
              <Magnet className="w-4 h-4" />
            </button>
          </div>
          {!readOnly && (
            <>
              <div className="w-px h-4 bg-slate-200 mx-2" />
              <div className="flex items-center gap-1">
                <button className={`p-1.5 rounded transition-colors ${canUndo ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-300'}`} disabled={!canUndo} onClick={() => engine.undo()}>
                  <Undo2 className="w-4 h-4" />
                </button>
                <button className={`p-1.5 rounded transition-colors ${canRedo ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-300'}`} disabled={!canRedo} onClick={() => engine.redo()}>
                  <Redo2 className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
          <div className="flex-1" />
          <div className="text-xs font-medium text-slate-500 tabular-nums">
            {objects.length} objects{connections.length ? ` · ${connections.length} links` : ''}{selectedIds.length > 0 ? ` · ${selectedIds.length} selected` : ''}
          </div>
          <div className="hidden sm:block text-[11px] text-slate-400">
            Grid {grid.enabled ? 'on' : 'off'} · Snap {snapToGrid ? 'on' : 'off'}
          </div>
        </div>
      )}

      <ExportDialog
        open={showExportDialog}
        objectsCount={objects.length}
        selectedCount={selectedIds.length}
        onClose={() => setShowExportDialog(false)}
        onConfirm={(format, opts) =>
          onExport(format, objects, connections, {
            ...opts,
            selectedIds,
            viewport: {
              x: viewport.x,
              y: viewport.y,
              zoom: viewport.zoom,
              width: typeof window !== 'undefined' ? window.innerWidth : 1200,
              height: typeof window !== 'undefined' ? window.innerHeight : 800,
            },
          })
        }
      />

      {taskModalObjectId && (
        <TaskModal
          objectId={taskModalObjectId}
          objectTitle={objects.find((o) => o.id === taskModalObjectId)?.text ?? ''}
          tasks={projectTasks ?? []}
          members={projectMembers ?? []}
          onClose={() => setTaskModalObjectId(null)}
          onPick={(taskId, opts) => {
            const t = (projectTasks ?? []).find((x) => x.id === taskId);
            engine.updateObject(taskModalObjectId, {
              type: 'task',
              linkedTaskId: taskId,
              text: t?.title ?? objects.find((o) => o.id === taskModalObjectId)?.text ?? 'Task',
              liveData: {
                ...(objects.find((o) => o.id === taskModalObjectId)?.liveData ?? {}),
                taskId,
                key: t?.key,
                status: t?.status ?? 'planned',
                priority: t?.priority,
                assignee: t?.assignee,
                dueDate: t?.dueDate,
                blockedBy: t?.blockedBy,
                blocks: t?.blocks,
                isBlocked: t?.isBlocked,
                unresolvedBlockersCount: t?.unresolvedBlockersCount,
                commentsCount: (t as any)?.commentsCount ?? (Array.isArray((t as any)?.comments) ? (t as any)?.comments.length : 0),
                displayMode: opts.displayMode,
                theme: opts.theme,
              },
            });
            onLinkTask?.(taskModalObjectId, taskId, opts);
            setTaskModalObjectId(null);
          }}
          onCreate={async (input) => {
            if (!onCreateTask) return null;
            const created = await onCreateTask(input);
            return created;
          }}
        />
      )}
    </div>
  );
}
