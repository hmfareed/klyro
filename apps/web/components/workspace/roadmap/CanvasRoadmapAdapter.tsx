'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import { CanvasWorkspace } from './CanvasWorkspace';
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
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// Save status type
// ---------------------------------------------------------------------------

type SaveStatus = 'saved' | 'saving' | 'error';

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
  if (type === 'milestone') return 180;
  if (type === 'goal') return 220;
  if (type === 'project') return 240;
  return 200;
}

function getDefaultHeight(type: string): number {
  if (type === 'task') return 110;
  if (type === 'milestone') return 60;
  if (type === 'goal') return 80;
  if (type === 'project') return 120;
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
    case 'phase':
    case 'epic':
    case 'feature':
    case 'release':
      return 'shape';
    default:
      return 'shape';
  }
}

// ---------------------------------------------------------------------------
// Data conversion: API item -> CanvasObject
// ---------------------------------------------------------------------------

function convertItemToCanvasObject(item: any, index: number): CanvasObject {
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
      borderRadius: 10,
      textColor: item.style?.textColor ?? '#1e293b',
      fontSize: item.style?.fontSize ?? 13,
      textAlign: item.style?.textAlign ?? 'center',
    },
    liveData: {
      status: item.status,
      progress: item.progress,
      laneId: item.laneId,
      start: item.start,
      end: item.end,
      description: item.description,
      src: item.content?.src ?? item.liveData?.src,
      url: item.content?.url ?? item.liveData?.url,
    },
    createdAt: now,
    updatedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Data conversion: API connection -> CanvasConnection
// ---------------------------------------------------------------------------

function convertApiConnectionToCanvas(conn: any): CanvasConnection {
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
    style: {
      stroke: '#94a3b8',
      strokeWidth: 1.5,
    },
    semanticType: conn.semanticType,
  };
}

// ---------------------------------------------------------------------------
// Data conversion: CanvasObject -> API item payload
// ---------------------------------------------------------------------------

function convertCanvasObjectToApiItem(obj: CanvasObject): Record<string, unknown> {
  const live = obj.liveData as Record<string, unknown> | undefined;
  return {
    id: obj.id,
    type: obj.type,
    title: obj.text ?? '',
    description: live?.description,
    status: live?.status,
    progress: live?.progress,
    laneId: live?.laneId,
    start: live?.start,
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
    },
    style: obj.style,
    frameId: obj.frameId,
    linkedTaskId: obj.linkedTaskId,
  };
}

// ---------------------------------------------------------------------------
// Data conversion: CanvasConnection -> API connection payload
// ---------------------------------------------------------------------------

function convertCanvasConnectionToApi(conn: CanvasConnection): Record<string, unknown> {
  return {
    id: conn.id,
    sourceObjectId: conn.sourceObjectId,
    targetObjectId: conn.targetObjectId,
    sourceAnchor: conn.sourceAnchor,
    targetAnchor: conn.targetAnchor,
    connectionType: conn.connectorType,
    startArrow: conn.startArrow,
    endArrow: conn.endArrow,
    label: conn.label,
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
            className="px-3 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg transition disabled:opacity-50 shrink-0"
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
                  className="ml-3 shrink-0 px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:bg-blue-50 border border-transparent hover:border-blue-200 rounded-lg transition disabled:opacity-50 opacity-0 group-hover:opacity-100"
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
      : 'bg-slate-900';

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
  onClose,
}: CanvasRoadmapAdapterProps) {
  // ---------------------------------------------------------------------------
  // Derived initial canvas state (memoised from props on first render only)
  // ---------------------------------------------------------------------------

  const [canvasObjects] = useState<CanvasObject[]>(() =>
    (initialItems ?? []).map((item, index) => convertItemToCanvasObject(item, index))
  );

  const [canvasConnections] = useState<CanvasConnection[]>(() =>
    (initialConnections ?? []).map(convertApiConnectionToCanvas)
  );

  // ---------------------------------------------------------------------------
  // Save status
  // ---------------------------------------------------------------------------

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');

  // ---------------------------------------------------------------------------
  // Version history state
  // ---------------------------------------------------------------------------

  const [versions, setVersions] = useState<VersionEntry[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);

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

  // ---------------------------------------------------------------------------
  // onSave handler (called by CanvasWorkspace on any canvas mutation)
  // Debounced 500ms. Converts CanvasObject[] + CanvasConnection[] -> API payload.
  // ---------------------------------------------------------------------------

  const handleSave = useCallback(
    (objects: CanvasObject[], connections: CanvasConnection[]) => {
      // Cancel any pending debounced save
      if (saveTimerRef.current !== null) {
        clearTimeout(saveTimerRef.current);
      }

      setSaveStatus('saving');

      saveTimerRef.current = setTimeout(async () => {
        try {
          const payload = {
            items: objects.map(convertCanvasObjectToApiItem),
            connections: connections.map(convertCanvasConnectionToApi),
          };

          const res = await fetch(`/api/v1/roadmaps/${roadmapId}/canvas`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });

          if (res.ok) {
            setSaveStatus('saved');
          } else {
            setSaveStatus('error');
            showToast('Failed to save canvas. Changes may be lost.', 'error');
          }
        } catch {
          setSaveStatus('error');
          showToast('Network error while saving.', 'error');
        }
      }, 500);
    },
    [roadmapId]
  );

  // ---------------------------------------------------------------------------
  // onExport handler
  // ---------------------------------------------------------------------------

  const handleExport = useCallback(
    async (format: 'json' | 'svg' | 'pdf' | 'png', objects: CanvasObject[] = [], connections: CanvasConnection[] = []) => {
      if (format === 'json') {
        const data = {
          roadmapId,
          roadmapName,
          exportedAt: new Date().toISOString(),
          project: currentProject?.name,
          items: objects.map(convertCanvasObjectToApiItem),
          connections: connections.map(convertCanvasConnectionToApi),
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${roadmapName || 'roadmap'}-canvas.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Canvas exported as JSON', 'success');
        return;
      }

      if (format === 'svg') {
        window.open(`/api/v1/roadmaps/${roadmapId}/export?format=svg`, '_blank');
        return;
      }

      if (format === 'pdf') {
        window.open(`/api/v1/roadmaps/${roadmapId}/export?format=pdf`, '_blank');
        return;
      }

      if (format === 'png') {
        // Attempt server-side PNG export; fall back to a user-facing notice
        try {
          const res = await fetch(`/api/v1/roadmaps/${roadmapId}/export?format=png`);
          if (res.ok) {
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${roadmapName || 'roadmap'}-canvas.png`;
            a.click();
            URL.revokeObjectURL(url);
            showToast('Canvas exported as PNG', 'success');
          } else {
            showToast('PNG export coming soon', 'info');
          }
        } catch {
          showToast('PNG export coming soon', 'info');
        }
      }
    },
    [roadmapId, roadmapName, currentProject]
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
    try {
      const res = await fetch(`/api/v1/roadmaps/${roadmapId}/share`, {
        method: 'POST',
      });

      if (res.ok) {
        const json = await res.json();
        const token: string = json.data?.shareToken ?? '';
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const link = `${origin}/shared/roadmaps/${token}`;

        await navigator.clipboard.writeText(link).catch(() => {
          // Fallback: prompt user to copy manually
          window.prompt('Copy this share link:', link);
        });

        showToast('Share link copied to clipboard!', 'success');
      } else {
        showToast('Failed to generate share link.', 'error');
      }
    } catch {
      showToast('Network error while sharing.', 'error');
    }
  }, [roadmapId]);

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
        initialObjects={canvasObjects}
        initialConnections={canvasConnections}
        saveStatus={saveStatus}
        onSave={handleSave}
        onExport={handleExport}
        onConvertToTask={handleConvertToTask}
        onShare={handleShare}
        onVersionHistory={handleOpenVersionHistory}
        onClose={onClose}
        currentProject={currentProject}
      />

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
