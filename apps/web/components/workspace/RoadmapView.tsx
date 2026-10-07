'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  GitBranch,
  Plus,
  Layers,
  Flag,
  Calendar,
  Share2,
  Download,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  ChevronRight,
  X,
  ExternalLink,
  Copy,
  Check,
  Filter,
  BarChart3,
  Columns,
  List as ListIcon,
  Trash2,
  PenLine,
} from 'lucide-react';
import {
  CanvasRoadmapAdapter,
  convertItemToCanvasObject,
  convertApiConnectionToCanvas,
} from './roadmap/CanvasRoadmapAdapter';
import { CanvasObjectRenderer } from './roadmap/CanvasObjectRenderer';
import { CanvasConnectors } from './roadmap/CanvasConnectors';

interface RoadmapViewProps {
  currentProject?: any;
  projects?: any[];
  onSelectProject?: (proj: any) => void;
  onCreateProject?: () => void;
  onAddItem?: () => void;
  onOpenTask?: (taskId: string) => void;
}

const DEFAULT_LANES = [
  { id: 'core', name: 'Core Initiatives', color: '#6366f1', badgeClass: 'bg-indigo-50 border-indigo-200 text-indigo-700' },
  { id: 'frontend', name: 'Frontend & UI', color: '#3b82f6', badgeClass: 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-500/20 dark:border-blue-500/40 dark:text-blue-200' },
  { id: 'backend', name: 'Backend & API', color: '#10b981', badgeClass: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
  { id: 'research', name: 'Research & AI', color: '#8b5cf6', badgeClass: 'bg-purple-50 border-purple-200 text-purple-700' },
];

const STATUS_CONFIG: Record<string, { label: string; class: string; dot: string }> = {
  planned: { label: 'Planned', class: 'bg-slate-50 text-slate-700 border-slate-200', dot: 'bg-slate-400' },
  in_progress: { label: 'In Progress', class: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  done: { label: 'Done', class: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  at_risk: { label: 'At Risk', class: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500' },
  blocked: { label: 'Blocked', class: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
};

export function RoadmapView({ currentProject, projects = [], onSelectProject, onCreateProject, onOpenTask }: RoadmapViewProps) {
  const [roadmaps, setRoadmaps] = useState<any[]>([]);
  const [activeRoadmap, setActiveRoadmap] = useState<any | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);

  // View & Filter State
  const [viewMode, setViewMode] = useState<'timeline' | 'board' | 'list'>('timeline');
  const [laneFilter, setLaneFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Visual Workspace Engine state (Spec §4-18, incremental wiring)
  const [connections, setConnections] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [versions, setVersions] = useState<any[]>([]);
  const [showVersions, setShowVersions] = useState(false);
  const [versionNote, setVersionNote] = useState('');
  const [canvasStatus, setCanvasStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  // Full-screen canvas workspace — opens only via the Open Canvas button
  const [canvasMode, setCanvasMode] = useState(false);


  // Modals & Drawers
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareLink, setShareLink] = useState('');
  const [copied, setCopied] = useState(false);

  // Form State for creating / editing item
  const [itemForm, setItemForm] = useState({
    title: '',
    description: '',
    laneId: 'core',
    type: 'feature',
    status: 'planned',
    start: new Date().toISOString().slice(0, 10),
    end: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    progress: 0,
    color: '#2563EB',
  });

  const projId = currentProject?.id || currentProject?._id;

  // 1. Fetch project's roadmaps
  useEffect(() => {
    if (!projId) {
      setRoadmaps([]);
      setActiveRoadmap(null);
      setItems([]);
      setDataLoading(false);
      return;
    }

    async function loadRoadmaps() {
      try {
        setLoading(true);
        setDataLoading(true);
        const res = await fetch(`/api/v1/projects/${projId}/roadmaps`);
        if (res.ok) {
          const json = await res.json();
          const list = json.data || [];
          setRoadmaps(list);
          if (list.length > 0) {
            setActiveRoadmap(list[0]);
          } else {
            setDataLoading(false);
          }
        }
      } catch (err) {
        console.error('Failed to load roadmaps:', err);
        setDataLoading(false);
      } finally {
        setLoading(false);
      }
    }

    loadRoadmaps();
  }, [projId]);

  // 2. Fetch active roadmap's items (+ connections & versions for canvas engine)
  const loadRoadmapData = useCallback(async () => {
    if (!activeRoadmap) {
      setDataLoading(false);
      return;
    }
    const rmId = activeRoadmap.id || activeRoadmap._id;
    try {
      setDataLoading(true);
      const [itemsRes, connsRes] = await Promise.all([
        fetch(`/api/v1/roadmaps/${rmId}/items`),
        fetch(`/api/v1/roadmaps/${rmId}/connections`),
      ]);
      if (itemsRes.ok) {
        const json = await itemsRes.json();
        setItems(json.data || []);
      }
      if (connsRes.ok) {
        const json = await connsRes.json();
        setConnections(json.data || []);
      }
    } catch (err) {
      console.error('Failed to load roadmap data:', err);
    } finally {
      setDataLoading(false);
    }
  }, [activeRoadmap]);

  // 2. Fetch active roadmap's items (+ connections & versions for canvas engine)
  useEffect(() => {
    if (!activeRoadmap) {
      setItems([]);
      setConnections([]);
      setVersions([]);
      setDataLoading(false);
      return;
    }
    const rmId = activeRoadmap.id || activeRoadmap._id;

    loadRoadmapData();

    async function loadVersions() {
      try {
        const res = await fetch(`/api/v1/roadmaps/${rmId}/versions`);
        if (res.ok) {
          const json = await res.json();
          setVersions(json.data || []);
        }
      } catch {
        // versions table may be empty on first run — non-fatal
      }
    }

    loadVersions();
  }, [activeRoadmap, loadRoadmapData]);

  // Templates list (lazy, for "New from template" picker)
  useEffect(() => {
    async function loadTemplates() {
      try {
        const res = await fetch('/api/v1/roadmaps/templates');
        if (res.ok) {
          const json = await res.json();
          setTemplates(json.data || []);
        }
      } catch {
        // non-fatal
      }
    }
    loadTemplates();
  }, []);

  // Create Item Handler
  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoadmap) return;
    const rmId = activeRoadmap.id || activeRoadmap._id;

    try {
      const res = await fetch(`/api/v1/roadmaps/${rmId}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: projId,
          title: itemForm.title.trim(),
          description: itemForm.description.trim(),
          laneId: itemForm.laneId,
          type: itemForm.type,
          status: itemForm.status,
          start: new Date(itemForm.start).toISOString(),
          end: itemForm.end ? new Date(itemForm.end).toISOString() : undefined,
          progress: Number(itemForm.progress) || 0,
          color: itemForm.color,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        setItems((prev) => [...prev, json.data]);
        setCreateModalOpen(false);
        setItemForm({
          title: '',
          description: '',
          laneId: 'core',
          type: 'feature',
          status: 'planned',
          start: new Date().toISOString().slice(0, 10),
          end: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
          progress: 0,
          color: '#2563EB',
        });
      }
    } catch (err) {
      console.error('Failed to create roadmap item:', err);
    }
  };

  // roadmaps.md acceptance: moving a bar updates the source in one action,
  // undo available (Cmd/Ctrl+Z) for 30s.
  const [lastUndo, setLastUndo] = useState<{ itemId: string; prev: any; at: number } | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);

  // Update Item Handler
  const handleUpdateItem = async (itemId: string, updates: Record<string, any>) => {
    if (!activeRoadmap) return;
    const rmId = activeRoadmap.id || activeRoadmap._id;
    const prev = items.find((it) => (it.id || it._id) === itemId) || null;

    try {
      const res = await fetch(`/api/v1/roadmaps/${rmId}/items/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });

      if (res.ok) {
        const json = await res.json();
        setItems((prevItems) => prevItems.map((it) => ((it.id || it._id) === itemId ? json.data : it)));
        setSelectedItem(null);
        if (prev) setLastUndo({ itemId, prev, at: Date.now() });
      }
    } catch (err) {
      console.error('Failed to update roadmap item:', err);
    }
  };

  const handleUndo = async () => {
    if (!activeRoadmap || !lastUndo || undoBusy) return;
    if (Date.now() - lastUndo.at > 30000) {
      setLastUndo(null);
      return;
    }
    const rmId = activeRoadmap.id || activeRoadmap._id;
    setUndoBusy(true);
    try {
      const { id, _id, createdAt, updatedAt, ...rest } = lastUndo.prev || {};
      const res = await fetch(`/api/v1/roadmaps/${rmId}/items/${lastUndo.itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rest),
      });
      if (res.ok) {
        const json = await res.json();
        const restored = json.data;
        setItems((prevItems) => prevItems.map((it) => ((it.id || it._id) === lastUndo.itemId ? restored : it)));
      }
    } catch (err) {
      console.error('Failed to undo roadmap change:', err);
    } finally {
      setUndoBusy(false);
      setLastUndo(null);
    }
  };

  // Cmd/Ctrl+Z undo within 30s of an item change.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || e.shiftKey) return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (!lastUndo || Date.now() - lastUndo.at > 30000) return;
      e.preventDefault();
      handleUndo();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  // Expire the undo window after 30s.
  useEffect(() => {
    if (!lastUndo) return;
    const ms = 30000 - (Date.now() - lastUndo.at);
    if (ms <= 0) {
      setLastUndo(null);
      return;
    }
    const timer = setTimeout(() => setLastUndo(null), ms);
    return () => clearTimeout(timer);
  }, [lastUndo]);

  // roadmaps.md: dependency warnings when a dependent item starts before its
  // predecessor ends. Connection field names vary — read defensively.
  const dependencyWarnings = React.useMemo(() => {
    if (!connections || connections.length === 0 || items.length === 0) return [];
    const byId = new Map<string, any>();
    for (const it of items) byId.set(it.id || it._id, it);
    const warnings: { id: string; text: string }[] = [];
    for (const c of connections) {
      const fromId = c.fromItemId || c.from || c.source || c.sourceId;
      const toId = c.toItemId || c.to || c.target || c.targetId;
      const from = byId.get(fromId);
      const to = byId.get(toId);
      if (!from || !to || !from.end || !to.start) continue;
      if (+new Date(to.start) < +new Date(from.end)) {
        warnings.push({
          id: c.id || c._id || `${fromId}-${toId}`,
          text: `“${to.title || 'Untitled'}” starts before “${from.title || 'Untitled'}” ends`,
        });
      }
    }
    return warnings;
  }, [connections, items]);

  // Delete Item Handler
  const handleDeleteItem = async (itemId: string) => {
    if (!confirm('Are you sure you want to delete this roadmap item?')) return;
    if (!activeRoadmap) return;
    const rmId = activeRoadmap.id || activeRoadmap._id;

    try {
      const res = await fetch(`/api/v1/roadmaps/${rmId}/items/${itemId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        setItems((prev) => prev.filter((it) => (it.id || it._id) !== itemId));
        setSelectedItem(null);
      }
    } catch (err) {
      console.error('Failed to delete roadmap item:', err);
    }
  };

  // Share Roadmap Handler
  const handleOpenShare = async () => {
    if (!activeRoadmap) return;
    const rmId = activeRoadmap.id || activeRoadmap._id;

    try {
      const res = await fetch(`/api/v1/roadmaps/${rmId}/share`, {
        method: 'POST',
      });
      if (res.ok) {
        const json = await res.json();
        const token = json.data?.shareToken;
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        setShareLink(`${origin}/api/v1/public/roadmaps/${token}`);
        setShareModalOpen(true);
      }
    } catch (err) {
      console.error('Failed to share roadmap:', err);
    }
  };

  // Export JSON
  const handleExportJSON = () => {
    const data = {
      project: currentProject?.name,
      roadmap: activeRoadmap?.name,
      exportedAt: new Date().toISOString(),
      items,
      connections,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeRoadmap?.name || 'roadmap'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Export SVG via server renderer (Spec §17, §60)
  const handleExportSVG = () => {
    if (!activeRoadmap) return;
    const rmId = activeRoadmap.id || activeRoadmap._id;
    window.open(`/api/v1/roadmaps/${rmId}/export?format=svg`, '_blank');
  };

  // Duplicate item (Spec §63)
  const handleDuplicateItem = async (itemId: string) => {
    if (!activeRoadmap) return;
    const rmId = activeRoadmap.id || activeRoadmap._id;
    setActionBusy(`dup-${itemId}`);
    try {
      const res = await fetch(`/api/v1/roadmaps/${rmId}/items/${itemId}/duplicate`, { method: 'POST' });
      if (res.ok) {
        const json = await res.json();
        setItems((prev) => [...prev, json.data]);
      }
    } catch (err) {
      console.error('Failed to duplicate item:', err);
    } finally {
      setActionBusy(null);
    }
  };

  // Duplicate roadmap
  const handleDuplicateRoadmap = async () => {
    if (!activeRoadmap) return;
    const rmId = activeRoadmap.id || activeRoadmap._id;
    setActionBusy('dup-roadmap');
    try {
      const res = await fetch(`/api/v1/roadmaps/${rmId}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const json = await res.json();
        setRoadmaps((prev) => [...prev, json.data]);
        setActiveRoadmap(json.data);
      }
    } catch (err) {
      console.error('Failed to duplicate roadmap:', err);
    } finally {
      setActionBusy(null);
    }
  };

  // Convert roadmap object -> real task (Spec §11)
  const handleConvertToTask = async (itemId: string) => {
    if (!activeRoadmap || !projId) return;
    setActionBusy(`convert-${itemId}`);
    try {
      const res = await fetch(`/api/v1/roadmaps/${activeRoadmap.id || activeRoadmap._id}/items/${itemId}/convert-to-task`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: projId }),
      });
      if (res.ok) {
        const json = await res.json();
        setItems((prev) =>
          prev.map((it) =>
            (it.id || it._id) === itemId ? { ...it, type: 'task', linkedTaskId: json.data?.id } : it
          )
        );
        alert(`Task created: ${json.data?.key || json.data?.id}`);
      } else {
        const errJson = await res.json().catch(() => ({}));
        alert(errJson?.error || 'Failed to convert to task');
      }
    } catch (err) {
      console.error('Failed to convert to task:', err);
    } finally {
      setActionBusy(null);
    }
  };

  // Save version snapshot (Spec §16)
  const handleCreateVersion = async () => {
    if (!activeRoadmap) return;
    const rmId = activeRoadmap.id || activeRoadmap._id;
    setCanvasStatus('saving');
    try {
      const res = await fetch(`/api/v1/roadmaps/${rmId}/versions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: versionNote }),
      });
      if (res.ok) {
        const json = await res.json();
        setVersions((prev) => [json.data, ...prev]);
        setVersionNote('');
        setCanvasStatus('saved');
      } else {
        setCanvasStatus('error');
      }
    } catch {
      setCanvasStatus('error');
    }
  };

  // Restore version
  const handleRestoreVersion = async (version: number) => {
    if (!activeRoadmap || !confirm(`Restore version ${version}? Current canvas will be replaced.`)) return;
    const rmId = activeRoadmap.id || activeRoadmap._id;
    setCanvasStatus('saving');
    try {
      const res = await fetch(`/api/v1/roadmaps/${rmId}/versions/${version}/restore`, { method: 'POST' });
      if (res.ok) {
        const itemsRes = await fetch(`/api/v1/roadmaps/${rmId}/items`);
        if (itemsRes.ok) {
          const json = await itemsRes.json();
          setItems(json.data || []);
        }
        const connsRes = await fetch(`/api/v1/roadmaps/${rmId}/connections`);
        if (connsRes.ok) {
          const json = await connsRes.json();
          setConnections(json.data || []);
        }
        setCanvasStatus('saved');
        setShowVersions(false);
      } else {
        setCanvasStatus('error');
      }
    } catch {
      setCanvasStatus('error');
    }
  };

  // Create roadmap from template (Spec §15)
  const handleCreateFromTemplate = async (templateKey: string) => {
    if (!projId) return;
    setActionBusy(`tpl-${templateKey}`);
    try {
      const res = await fetch(`/api/v1/projects/${projId}/roadmaps/from-template`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateKey }),
      });
      if (res.ok) {
        const json = await res.json();
        setRoadmaps((prev) => [...prev, json.data]);
        setActiveRoadmap(json.data);
        setShowTemplates(false);
      }
    } catch (err) {
      console.error('Failed to create from template:', err);
    } finally {
      setActionBusy(null);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Filtered items
  const filteredItems = items.filter((item) => {
    const matchLane = laneFilter === 'all' || item.laneId === laneFilter;
    const matchSearch =
      item.title?.toLowerCase().includes(search.toLowerCase()) ||
      item.description?.toLowerCase().includes(search.toLowerCase());
    return matchLane && matchSearch;
  });

  // Derived metrics
  const totalCount = items.length;
  const inProgressCount = items.filter((it) => it.status === 'in_progress').length;
  const doneCount = items.filter((it) => it.status === 'done').length;
  const atRiskCount = items.filter((it) => it.status === 'at_risk' || it.status === 'blocked').length;

  if (!currentProject) {
    return (
      <div className="bg-white border border-line-soft rounded-2xl p-12 text-center space-y-4 max-w-lg mx-auto mt-8 shadow-sm">
        <GitBranch className="w-12 h-12 text-blue-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">Select or Create a Project</h3>
        <p className="text-xs text-slate-500">
          Roadmaps belong to projects. Please select an existing project or create a new one to view its delivery timeline.
        </p>
        {projects.length > 0 ? (
          <div className="flex flex-wrap gap-2 justify-center pt-2">
            {projects.map((p) => (
              <button
                key={p.id || p._id}
                onClick={() => onSelectProject?.(p)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 hover:border-primary hover:bg-blue-50 dark:hover:bg-blue-500/20 text-xs font-semibold text-slate-700 transition"
              >
                {p.name}
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={onCreateProject}
            className="px-4 py-2 bg-primary text-white rounded-xl text-xs font-semibold hover:bg-primary-hover transition shadow-sm"
          >
            Create Project
          </button>
        )}
      </div>
    );
  }

  // ── Canvas diagram skeleton loading ─────────────────────────────────────
  // Renders a visual flowchart/diagram skeleton screen with nodes & connectors
  // matching the diagram layout while roadmap items & connections load.
  // ─────────────────────────────────────────────────────────────────────────

  function CanvasDiagramSkeleton() {
    return (
      <div
        className="relative w-full h-[460px] overflow-hidden select-none"
        style={{
          backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.25) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        {/* SVG Flowchart Connector Paths with Arrowheads */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 900 460"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="skel-gradient-1" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.8" />
            </linearGradient>
            <linearGradient id="skel-gradient-2" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.8" />
            </linearGradient>
            <marker
              id="skel-arrow-blue"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#6366f1" opacity="0.8" />
            </marker>
            <marker
              id="skel-arrow-green"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#3b82f6" opacity="0.8" />
            </marker>
          </defs>

          {/* Top flow: Node 1 -> Node 2 -> Node 3 */}
          <path
            d="M 315 140 L 410 140"
            stroke="url(#skel-gradient-1)"
            strokeWidth="2"
            strokeDasharray="6 4"
            markerEnd="url(#skel-arrow-blue)"
            className="animate-pulse"
          />
          <path
            d="M 505 140 L 610 140"
            stroke="url(#skel-gradient-1)"
            strokeWidth="2"
            strokeDasharray="6 4"
            markerEnd="url(#skel-arrow-blue)"
            className="animate-pulse"
          />

          {/* Branch flow: Node 1 down to Node 4 */}
          <path
            d="M 215 195 L 215 315 L 235 315"
            stroke="url(#skel-gradient-2)"
            strokeWidth="2"
            strokeDasharray="6 4"
            markerEnd="url(#skel-arrow-green)"
            className="animate-pulse"
          />

          {/* Bottom flow: Node 4 -> Node 5 */}
          <path
            d="M 450 315 L 530 315"
            stroke="url(#skel-gradient-2)"
            strokeWidth="2"
            strokeDasharray="6 4"
            markerEnd="url(#skel-arrow-green)"
            className="animate-pulse"
          />
        </svg>

        {/* Node 1: Primary initiative card */}
        <div className="absolute left-[11%] top-[19%] w-[24%] min-w-[160px] p-3.5 rounded-2xl bg-slate-900/80 border border-slate-700/60 shadow-xl backdrop-blur-md animate-pulse space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-md bg-blue-500/40" />
              <div className="h-3.5 bg-slate-700/90 rounded-md w-24" />
            </div>
            <div className="h-3 bg-blue-500/30 rounded-full w-8" />
          </div>
          <div className="h-2 bg-slate-800/80 rounded w-4/5" />
          <div className="h-2 bg-slate-800/60 rounded w-3/5" />
          <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden mt-1">
            <div className="bg-blue-500/40 h-1.5 rounded-full w-2/3" />
          </div>
        </div>

        {/* Node 2: Circular milestone/decision node (matches user's circle) */}
        <div className="absolute left-[45%] top-[20%] w-[10%] min-w-[76px] aspect-square rounded-full bg-emerald-950/70 border border-emerald-500/50 shadow-xl backdrop-blur-md animate-pulse flex flex-col items-center justify-center p-2">
          <div className="w-5 h-5 rounded-full bg-emerald-500/40 mb-1" />
          <div className="h-2 bg-emerald-400/40 rounded w-10" />
        </div>

        {/* Node 3: Milestone / Target card */}
        <div className="absolute left-[68%] top-[19%] w-[21%] min-w-[150px] p-3.5 rounded-2xl bg-purple-950/40 border border-purple-500/40 shadow-xl backdrop-blur-md animate-pulse space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-3.5 h-3.5 rotate-45 rounded-xs bg-purple-500/50" />
              <div className="h-3.5 bg-purple-400/30 rounded w-20" />
            </div>
            <div className="w-2 h-2 rounded-full bg-purple-400/60" />
          </div>
          <div className="h-2 bg-slate-700/60 rounded w-3/4" />
        </div>

        {/* Node 4: Secondary track feature card */}
        <div className="absolute left-[26%] top-[58%] w-[24%] min-w-[160px] p-3.5 rounded-2xl bg-slate-900/80 border border-slate-700/60 shadow-xl backdrop-blur-md animate-pulse space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-md bg-amber-500/40" />
              <div className="h-3.5 bg-slate-700/90 rounded-md w-28" />
            </div>
            <div className="h-3 bg-amber-500/30 rounded-full w-10" />
          </div>
          <div className="h-2 bg-slate-800/80 rounded w-5/6" />
          <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden mt-1">
            <div className="bg-amber-500/40 h-1.5 rounded-full w-1/2" />
          </div>
        </div>

        {/* Node 5: Release node */}
        <div className="absolute left-[59%] top-[58%] w-[24%] min-w-[160px] p-3.5 rounded-2xl bg-slate-900/80 border border-slate-700/60 shadow-xl backdrop-blur-md animate-pulse space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-md bg-indigo-500/40" />
            <div className="h-3.5 bg-slate-700/90 rounded-md w-24" />
          </div>
          <div className="h-2 bg-slate-800/80 rounded w-3/4" />
          <div className="flex items-center gap-2 pt-1">
            <div className="w-4 h-4 rounded-full bg-slate-800" />
            <div className="h-2 bg-slate-700/60 rounded w-16" />
          </div>
        </div>

        {/* Bottom badge */}
        <div className="absolute bottom-4 left-4 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-400 text-xs font-medium shadow-md">
          <div className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
          <span>Loading canvas diagram…</span>
        </div>
      </div>
    );
  }

  // ── Canvas preview mode ──────────────────────────────────────────────────
  // Renders the real canvas objects and connectors using CanvasObjectRenderer
  // and CanvasConnectors, exactly matching what was designed in the canvas editor.
  // ─────────────────────────────────────────────────────────────────────────

  function CanvasPreview({
    items: previewItems,
    connections: previewConnections,
  }: {
    items: any[];
    connections: any[];
  }) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState({ width: 900, height: 460 });

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const update = () => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          setSize({ width: r.width, height: r.height });
        }
      };
      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    // Deduplicate items & connections by ID to prevent duplicate React keys
    const dedupedItems = useMemo(() => {
      const map = new Map<string, any>();
      for (const it of previewItems) {
        const k = it.id || it._id;
        if (k) map.set(String(k), it);
      }
      return Array.from(map.values());
    }, [previewItems]);

    const dedupedConnections = useMemo(() => {
      const map = new Map<string, any>();
      for (const c of previewConnections) {
        const k = c.id || c._id;
        if (k) map.set(String(k), c);
      }
      return Array.from(map.values());
    }, [previewConnections]);

    const canvasObjects = useMemo(() => {
      return dedupedItems.map((item, index) => convertItemToCanvasObject(item, index));
    }, [dedupedItems]);

    const canvasConnections = useMemo(() => {
      const list = dedupedConnections.map(convertApiConnectionToCanvas);
      const connPairs = new Set(list.map((c) => `${c.sourceObjectId}->${c.targetObjectId}`));
      for (const itemB of dedupedItems ?? []) {
        const rawBlockedBy: any[] = Array.isArray(itemB.blockedBy) ? itemB.blockedBy : [];
        if (rawBlockedBy.length === 0) continue;
        const itemBId = String(itemB.id ?? itemB._id);
        for (const blocker of rawBlockedBy) {
          const blockerId = typeof blocker === 'object' && blocker !== null ? (blocker.id ?? blocker._id) : blocker;
          if (!blockerId) continue;
          const itemA = (dedupedItems ?? []).find(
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
    }, [dedupedConnections, dedupedItems]);

    const noop = useCallback(() => {}, []);

    if (canvasObjects.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400 py-24">
          <GitBranch className="w-10 h-10 opacity-30" />
          <p className="text-xs font-medium">Canvas is empty — click to open and start designing</p>
        </div>
      );
    }

    // Calculate bounding box across all objects
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const obj of canvasObjects) {
      minX = Math.min(minX, obj.x);
      minY = Math.min(minY, obj.y);
      maxX = Math.max(maxX, obj.x + (obj.width || 200));
      maxY = Math.max(maxY, obj.y + (obj.height || 100));
    }

    if (!isFinite(minX)) {
      minX = 80;
      minY = 80;
      maxX = 880;
      maxY = 480;
    }

    const boxW = Math.max(maxX - minX, 100);
    const boxH = Math.max(maxY - minY, 100);

    const padding = 70;
    const scale = Math.min(
      (size.width - padding * 2) / boxW,
      (size.height - padding * 2) / boxH,
      1.0
    );
    const zoom = Math.max(scale, 0.2);

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const tx = size.width / 2 - centerX * zoom;
    const ty = size.height / 2 - centerY * zoom;

    return (
      <div
        ref={containerRef}
        className="relative w-full h-full overflow-hidden select-none"
        style={{
          minHeight: 460,
          height: '100%',
          backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.25) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <div
          className="absolute origin-top-left pointer-events-none [&>*]:pointer-events-auto"
          style={{
            width: 4000,
            height: 4000,
            transform: `translate(${tx}px, ${ty}px) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
        >
          {/* Frames and sections */}
          {canvasObjects
            .filter((o) => o.type === 'frame' || o.type === 'section')
            .map((obj, i) => (
              <CanvasObjectRenderer
                key={`frame-${obj.id}-${i}`}
                obj={obj}
                isSelected={false}
                zoom={zoom}
                onMouseDown={noop}
                onDoubleClick={noop}
                onContextMenu={noop}
                onOpenTask={onOpenTask}
              />
            ))}

          {/* Connectors */}
          <CanvasConnectors
            connections={canvasConnections}
            objects={canvasObjects}
            selectedIds={[]}
            zoom={zoom}
          />

          {/* Other canvas objects (shapes, notes, tasks, milestones, etc.) */}
          {[...canvasObjects]
            .filter((o) => o.type !== 'frame' && o.type !== 'section')
            .sort((a, b) => a.zIndex - b.zIndex)
            .map((obj, i) => (
              <CanvasObjectRenderer
                key={`obj-${obj.id}-${i}`}
                obj={obj}
                isSelected={false}
                zoom={zoom}
                onMouseDown={noop}
                onDoubleClick={(e, o) => {
                  const tid = o.linkedTaskId || (o.liveData as any)?.taskId || (o.liveData as any)?.id;
                  if (tid && onOpenTask) {
                    onOpenTask(tid);
                  }
                }}
                onContextMenu={noop}
                onOpenTask={onOpenTask}
              />
            ))}
        </div>
      </div>
    );
  }

  // Deduplicate items for KPI metrics bar
  const dedupedItemsForStats = useMemo(() => {
    const map = new Map<string, any>();
    for (const it of items) {
      const k = it.id || it._id;
      if (k) map.set(String(k), it);
    }
    return Array.from(map.values());
  }, [items]);

  const isCanvasLoading = loading || dataLoading;

  return (
    <>
      {/* Full-screen Canvas Workspace */}
      {canvasMode && activeRoadmap && (
        <CanvasRoadmapAdapter
          roadmapId={activeRoadmap.id || activeRoadmap._id}
          roadmapName={activeRoadmap.name || 'Roadmap'}
          initialItems={items}
          initialConnections={connections}
          currentProject={currentProject}
          onClose={() => {
            setCanvasMode(false);
            loadRoadmapData();
          }}
        />
      )}

    {/* ── CANVAS PREVIEW MODE ─────────────────────────────────────────────── */}
    {activeRoadmap && !canvasMode && (
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                {activeRoadmap.name || 'Roadmap'}
              </h2>
              <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 dark:bg-zinc-800 dark:text-zinc-400 rounded-md px-2 py-0.5">
                {currentProject.name}
              </span>
            </div>
            {activeRoadmap.description && (
              <p className="text-xs text-slate-500 mt-0.5">{activeRoadmap.description}</p>
            )}
          </div>

          {/* Edit in Canvas button */}
          <button
            type="button"
            disabled={isCanvasLoading}
            onClick={() => setCanvasMode(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-xl text-sm font-semibold shadow-md transition"
          >
            <PenLine className="w-4 h-4" />
            <span>Edit in Canvas</span>
          </button>
        </div>

        {/* Canvas Preview with Diagram-Matching Skeleton */}
        <div
          className="relative w-full rounded-2xl overflow-hidden border border-[#1e293b] shadow-xl cursor-pointer group"
          style={{ background: '#090d16', minHeight: 460 }}
          onClick={() => {
            if (!isCanvasLoading) setCanvasMode(true);
          }}
          title={isCanvasLoading ? 'Loading canvas diagram…' : 'Click to open canvas editor'}
        >
          {isCanvasLoading ? (
            <CanvasDiagramSkeleton />
          ) : (
            <>
              <div className="w-full" style={{ height: 460 }}>
                <CanvasPreview items={items} connections={connections} />
              </div>
              {/* Hover overlay */}
              <div className="absolute inset-0 bg-blue-600/0 group-hover:bg-blue-600/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                <span className="bg-[#0C66E4] text-white text-sm font-semibold px-5 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
                  <PenLine className="w-4 h-4" />
                  Edit in Canvas
                </span>
              </div>
            </>
          )}
        </div>

        {/* Quick stats row */}
        {isCanvasLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white dark:bg-zinc-900 border border-line-soft rounded-xl p-3.5 shadow-sm animate-pulse space-y-2">
                <div className="h-2.5 bg-slate-200 dark:bg-zinc-800 rounded w-1/2" />
                <div className="h-6 bg-slate-200 dark:bg-zinc-800 rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-zinc-900 border border-line-soft rounded-xl p-3.5 shadow-sm">
              <span className="text-[11px] font-medium text-slate-500">Total Objects</span>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">{dedupedItemsForStats.length}</div>
            </div>
            <div className="bg-white dark:bg-zinc-900 border border-line-soft rounded-xl p-3.5 shadow-sm">
              <span className="text-[11px] font-medium text-amber-600">In Progress</span>
              <div className="text-xl font-bold text-amber-700 mt-1">{dedupedItemsForStats.filter((it) => it.status === 'in_progress').length}</div>
            </div>
            <div className="bg-white dark:bg-zinc-900 border border-line-soft rounded-xl p-3.5 shadow-sm">
              <span className="text-[11px] font-medium text-emerald-600">Completed</span>
              <div className="text-xl font-bold text-emerald-700 mt-1">{dedupedItemsForStats.filter((it) => it.status === 'done').length}</div>
            </div>
            <div className="bg-white dark:bg-zinc-900 border border-line-soft rounded-xl p-3.5 shadow-sm">
              <span className="text-[11px] font-medium text-rose-600">At Risk / Blocked</span>
              <div className="text-xl font-bold text-rose-700 mt-1">{dedupedItemsForStats.filter((it) => it.status === 'at_risk' || it.status === 'blocked').length}</div>
            </div>
          </div>
        )}
      </div>
    )}

    {/* ── NO ROADMAP YET — empty state ────────────────────────────────────── */}
    {!activeRoadmap && !loading && !canvasMode && (
      <div className="bg-white dark:bg-zinc-900 border border-line-soft rounded-2xl p-12 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center mx-auto">
          <GitBranch className="w-7 h-7 text-blue-500" />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-800 dark:text-white">No roadmap yet</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Design your roadmap visually on the canvas — add milestones, epics, phases, and connections.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            // Create a blank roadmap first, then open canvas
            if (!projId) return;
            try {
              const res = await fetch(`/api/v1/projects/${projId}/roadmaps`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: `${currentProject.name} Roadmap` }),
              });
              if (res.ok) {
                const json = await res.json();
                setRoadmaps((prev) => [...prev, json.data]);
                setActiveRoadmap(json.data);
                setCanvasMode(true);
              }
            } catch (err) {
              console.error('Failed to create roadmap:', err);
            }
          }}
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#0C66E4] hover:bg-[#0052CC] text-white rounded-xl text-sm font-semibold shadow-md transition"
        >
          <PenLine className="w-4 h-4" />
          Create Roadmap on Canvas
        </button>
      </div>
    )}

    {loading && !activeRoadmap && !canvasMode && (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin w-6 h-6 rounded-full border-2 border-blue-500 border-t-transparent" />
      </div>
    )}

    <div className="space-y-6" style={{ display: 'none' }}>
      {/* 1. Header & Controls — kept for reference, hidden in canvas-preview mode */}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              {activeRoadmap?.name || 'Delivery Roadmap'}
            </h2>
            <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 rounded-md px-2 py-0.5">
              {currentProject.name}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Cross-functional milestones, epics, and release timelines across quarters.
          </p>
          {dependencyWarnings.length > 0 && (
            <p
              className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1"
              title={dependencyWarnings.map((w) => w.text).join('\n')}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{dependencyWarnings.length} dependency conflict{dependencyWarnings.length === 1 ? '' : 's'}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Open Canvas — primary entry to the visual workspace.
              Renders immediately (disabled while loading) so it paints with
              the other header buttons instead of popping in late. */}
          {activeRoadmap ? (
            <button
              type="button"
              onClick={() => setCanvasMode(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] text-white rounded-xl text-xs font-semibold shadow-sm transition"
              title="Open infinite canvas workspace"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>Open Canvas</span>
            </button>
          ) : loading ? (
            <button
              type="button"
              disabled
              aria-label="Loading canvas"
              title="Loading roadmap…"
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-200 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 rounded-xl text-xs font-semibold transition animate-pulse cursor-wait"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>Open Canvas</span>
            </button>
          ) : null}

          {/* View mode switcher */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-0.5 shadow-sm text-xs">
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                viewMode === 'timeline' ? 'bg-primary text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                viewMode === 'board' ? 'bg-primary text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                viewMode === 'list' ? 'bg-primary text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListIcon className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
          </div>

          {/* Canvas engine status */}
          <span
            className={`text-[11px] font-semibold px-2 py-1 rounded-md border ${
              canvasStatus === 'saved'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900/60'
                : canvasStatus === 'saving'
                  ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900/60'
                  : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900/60'
            }`}
            title="Autosave status for canvas bulk-save API"
          >
            {canvasStatus === 'saved' ? 'Saved ✓' : canvasStatus === 'saving' ? 'Saving…' : 'Save error'}
          </span>

          {/* Templates picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowTemplates(!showTemplates)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-semibold text-slate-700 shadow-sm transition"
              title="New roadmap from template (Spec §15)"
            >
              <Sparkles className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Templates</span>
            </button>
            {showTemplates && (
              <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-xl z-40 p-2 text-xs">
                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Start from template
                </div>
                {templates.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    disabled={actionBusy === `tpl-${t.key}`}
                    onClick={() => handleCreateFromTemplate(t.key)}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-50 transition disabled:opacity-50"
                  >
                    <div className="font-semibold text-slate-800">{t.name}</div>
                    <div className="text-[11px] text-slate-500">{t.description}</div>
                  </button>
                ))}
                {templates.length === 0 && (
                  <div className="px-2.5 py-3 text-slate-400 italic">Loading templates…</div>
                )}
              </div>
            )}
          </div>

          {/* Versions */}
          <button
            type="button"
            onClick={() => setShowVersions(!showVersions)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-semibold text-slate-700 shadow-sm transition"
            title={`Version history (${versions.length}) — Spec §16`}
          >
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">History{versions.length > 0 ? ` (${versions.length})` : ''}</span>
          </button>

          {/* Duplicate roadmap */}
          <button
            type="button"
            onClick={handleDuplicateRoadmap}
            disabled={actionBusy === 'dup-roadmap'}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-semibold text-slate-700 shadow-sm transition disabled:opacity-50"
            title="Duplicate roadmap with items + connections"
          >
            <Copy className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Duplicate</span>
          </button>

          {/* Export menu */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl shadow-sm text-xs overflow-hidden">
            <button
              type="button"
              onClick={handleExportJSON}
              className="flex items-center gap-1.5 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 transition"
              title="Export JSON (Spec §17)"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">JSON</span>
            </button>
            <button
              type="button"
              onClick={handleExportSVG}
              className="flex items-center gap-1.5 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 border-l border-slate-200 transition"
              title="Export SVG via server renderer (Spec §60)"
            >
              <span className="hidden sm:inline">SVG</span>
            </button>
          </div>

          {/* Share button */}
          <button
            type="button"
            onClick={handleOpenShare}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-semibold text-slate-700 shadow-sm transition"
            title="Public Share Link"
          >
            <Share2 className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Share</span>
          </button>

          {/* Add item button */}
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>

        </div>
      </div>

      {/* 2. KPI Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-line-soft rounded-xl p-3.5 shadow-sm">
          <span className="text-[11px] font-medium text-slate-500">Total Deliverables</span>
          <div className="text-xl font-bold text-slate-900 mt-1">{totalCount}</div>
        </div>
        <div className="bg-white border border-line-soft rounded-xl p-3.5 shadow-sm">
          <span className="text-[11px] font-medium text-amber-600">In Progress</span>
          <div className="text-xl font-bold text-amber-700 mt-1">{inProgressCount}</div>
        </div>
        <div className="bg-white border border-line-soft rounded-xl p-3.5 shadow-sm">
          <span className="text-[11px] font-medium text-emerald-600">Completed</span>
          <div className="text-xl font-bold text-emerald-700 mt-1">{doneCount}</div>
        </div>
        <div className="bg-white border border-line-soft rounded-xl p-3.5 shadow-sm">
          <span className="text-[11px] font-medium text-rose-600">At Risk / Blocked</span>
          <div className="text-xl font-bold text-rose-700 mt-1">{atRiskCount}</div>
        </div>
      </div>

      {/* 3. Filter Row */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs font-semibold text-slate-600">Lane:</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setLaneFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                laneFilter === 'all' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Tracks
            </button>
            {DEFAULT_LANES.map((l) => (
              <button
                key={l.id}
                onClick={() => setLaneFilter(l.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  laneFilter === l.id ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {l.name}
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          placeholder="Filter deliverables..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-primary w-48 shadow-sm"
        />
      </div>

      {/* 4. MAIN CONTENT VIEW */}
      {viewMode === 'timeline' && (
        <div className="bg-white border border-line-soft rounded-2xl p-6 shadow-[0_1px_3px_rgba(16,24,40,0.03)] space-y-6 overflow-x-auto">
          {/* Quarters Bar */}
          <div className="grid grid-cols-4 text-center text-xs font-bold text-slate-600 pb-3 border-b border-slate-200 min-w-[700px]">
            <div className="border-r border-slate-100">Q1 (Jan - Mar)</div>
            <div className="border-r border-slate-100">Q2 (Apr - Jun)</div>
            <div className="border-r border-slate-100">Q3 (Jul - Sep)</div>
            <div>Q4 (Oct - Dec)</div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 flex items-center justify-center mx-auto">
                <GitBranch className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-800">No deliverables scheduled</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Plot your team&apos;s epics, releases, and milestones across quarters to align execution.
              </p>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>Create First Roadmap Item</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6 min-w-[700px]">
              {DEFAULT_LANES.filter((l) => laneFilter === 'all' || laneFilter === l.id).map((lane) => {
                const laneItems = filteredItems.filter((it) => it.laneId === lane.id);
                return (
                  <div key={lane.id} className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${lane.badgeClass}`}>
                        {lane.name}
                      </span>
                      <span className="text-[11px] text-slate-400 font-medium">({laneItems.length})</span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 bg-slate-50/70 p-3 rounded-xl border border-slate-100 min-h-[64px] items-center relative">
                      {laneItems.map((item) => {
                        const statusConfig = STATUS_CONFIG[item.status] || STATUS_CONFIG.planned;
                        return (
                          <div
                            key={item.id || item._id}
                            onClick={() => setSelectedItem(item)}
                            className="col-span-2 my-1 cursor-pointer group"
                          >
                            <div
                              className="text-white text-xs font-semibold py-2 px-3 rounded-xl shadow-sm flex items-center justify-between gap-2 overflow-hidden hover:opacity-95 hover:shadow-md transition"
                              style={{ backgroundColor: item.color || '#2563EB' }}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <Layers className="w-3.5 h-3.5 flex-shrink-0" />
                                <span className="truncate">{item.title}</span>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <span className="text-[10px] font-bold bg-surface/20 px-1.5 py-0.5 rounded-full tabular-nums">
                                  {item.progress || 0}%
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {laneItems.length === 0 && (
                        <div className="col-span-4 text-center text-xs text-slate-400 italic py-2">
                          No items scheduled for this track
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. BOARD VIEW (Quarters) */}
      {viewMode === 'board' && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {['Q1', 'Q2', 'Q3', 'Q4'].map((quarter, qIdx) => {
            // Distribute items across quarters roughly based on start month
            const qItems = filteredItems.filter((it) => {
              const month = new Date(it.start).getMonth();
              return Math.floor(month / 3) === qIdx;
            });

            return (
              <div
                key={quarter}
                className="bg-white border border-line-soft rounded-2xl p-4 space-y-3 shadow-sm min-h-[300px]"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">{quarter}</h3>
                  <span className="text-[11px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                    {qItems.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {qItems.map((item) => (
                    <div
                      key={item.id || item._id}
                      onClick={() => setSelectedItem(item)}
                      className="p-3 bg-slate-50 border border-slate-200/70 hover:border-primary rounded-xl cursor-pointer transition shadow-xs space-y-2 group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold text-slate-800 group-hover:text-primary line-clamp-2">
                          {item.title}
                        </h4>
                        <span className="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-1.5 py-0.5 rounded-md flex-shrink-0">
                          {item.progress}%
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {item.description || 'No description.'}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                        <span className="capitalize">{item.laneId}</span>
                        <span className="capitalize text-slate-600 font-semibold">{item.status}</span>
                      </div>
                    </div>
                  ))}
                  {qItems.length === 0 && (
                    <div className="text-center py-8 text-xs text-slate-400 italic">No items</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. LIST VIEW */}
      {viewMode === 'list' && (
        <div className="bg-white border border-line-soft rounded-2xl overflow-hidden shadow-sm divide-y divide-slate-100">
          <div className="px-6 py-3 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider grid grid-cols-12 gap-4">
            <span className="col-span-5">Deliverable</span>
            <span className="col-span-2">Lane</span>
            <span className="col-span-2">Status</span>
            <span className="col-span-2">Progress</span>
            <span className="col-span-1 text-right">Actions</span>
          </div>

          {filteredItems.map((item) => {
            const statusConfig = STATUS_CONFIG[item.status] || STATUS_CONFIG.planned;
            return (
              <div
                key={item.id || item._id}
                onClick={() => setSelectedItem(item)}
                className="px-6 py-3.5 hover:bg-slate-50 transition cursor-pointer grid grid-cols-12 gap-4 items-center text-xs"
              >
                <div className="col-span-5 flex items-center gap-2.5">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                  <div>
                    <div className="font-bold text-slate-900">{item.title}</div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(item.start).toLocaleDateString()} {item.end && `- ${new Date(item.end).toLocaleDateString()}`}
                    </div>
                  </div>
                </div>

                <div className="col-span-2">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 capitalize">
                    {item.laneId}
                  </span>
                </div>

                <div className="col-span-2">
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${statusConfig.class}`}>
                    {statusConfig.label}
                  </span>
                </div>

                <div className="col-span-2 flex items-center gap-2">
                  <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-1.5 rounded-full bg-primary"
                      style={{ width: `${item.progress || 0}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-700">{item.progress || 0}%</span>
                </div>

                <div className="col-span-1 text-right">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteItem(item.id || item._id);
                    }}
                    className="p-1 text-slate-400 hover:text-rose-600 transition"
                    title="Delete item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {filteredItems.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-400">No deliverables found</div>
          )}
        </div>
      )}

      {/* 6c. VERSION HISTORY PANEL */}
      {showVersions && (
        <div className="bg-white border border-line-soft rounded-2xl p-5 shadow-sm space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Version history</h3>
            <button
              type="button"
              onClick={() => setShowVersions(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Version note (e.g. Before Q4 reshuffle)"
              value={versionNote}
              onChange={(e) => setVersionNote(e.target.value)}
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary"
            />
            <button
              type="button"
              onClick={handleCreateVersion}
              className="px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl font-semibold shadow-sm transition"
            >
              Save version
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {versions.map((v) => (
              <div key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-800">
                    v{v.version} {v.note ? `— ${v.note}` : ''}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {v.createdAt ? new Date(v.createdAt).toLocaleString() : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRestoreVersion(v.version)}
                  className="px-3 py-1.5 border border-slate-200 hover:border-primary hover:bg-blue-50 dark:hover:bg-blue-500/20 rounded-lg font-semibold text-slate-700 transition"
                >
                  Restore
                </button>
              </div>
            ))}
            {versions.length === 0 && (
              <div className="py-4 text-center text-slate-400 italic">
                No versions yet — save one before big canvas changes.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------------- MODAL: CREATE ITEM ---------------- */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-4 text-slate-900 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold">Add Roadmap Deliverable</h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateItem} className="space-y-3.5">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Deliverable Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. NextGen Microservices Migration"
                  value={itemForm.title}
                  onChange={(e) => setItemForm((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Track / Lane</label>
                  <select
                    value={itemForm.laneId}
                    onChange={(e) => setItemForm((prev) => ({ ...prev, laneId: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                  >
                    {DEFAULT_LANES.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Status</label>
                  <select
                    value={itemForm.status}
                    onChange={(e) => setItemForm((prev) => ({ ...prev, status: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                  >
                    <option value="planned">Planned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                    <option value="at_risk">At Risk</option>
                    <option value="blocked">Blocked</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={itemForm.start}
                    onChange={(e) => setItemForm((prev) => ({ ...prev, start: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Target End Date</label>
                  <input
                    type="date"
                    value={itemForm.end}
                    onChange={(e) => setItemForm((prev) => ({ ...prev, end: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Progress Percentage ({itemForm.progress}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={itemForm.progress}
                  onChange={(e) => setItemForm((prev) => ({ ...prev, progress: Number(e.target.value) }))}
                  className="w-full accent-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Objectives, deliverables, or dependencies..."
                  value={itemForm.description}
                  onChange={(e) => setItemForm((prev) => ({ ...prev, description: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-semibold text-white bg-primary hover:bg-primary-hover shadow-md transition"
                >
                  Create Deliverable
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- DRAWER: ITEM DETAIL / EDIT ---------------- */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end">
          <div className="bg-white w-full max-w-md h-full p-6 space-y-5 shadow-2xl flex flex-col justify-between overflow-y-auto text-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Deliverable Details
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Title</label>
                <input
                  type="text"
                  value={selectedItem.title}
                  onChange={(e) => setSelectedItem({ ...selectedItem, title: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-900 focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Status</label>
                  <select
                    value={selectedItem.status}
                    onChange={(e) => setSelectedItem({ ...selectedItem, status: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                  >
                    <option value="planned">Planned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                    <option value="at_risk">At Risk</option>
                    <option value="blocked">Blocked</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Lane</label>
                  <select
                    value={selectedItem.laneId}
                    onChange={(e) => setSelectedItem({ ...selectedItem, laneId: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                  >
                    {DEFAULT_LANES.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Progress ({selectedItem.progress || 0}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selectedItem.progress || 0}
                  onChange={(e) => setSelectedItem({ ...selectedItem, progress: Number(e.target.value) })}
                  className="w-full accent-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Description</label>
                <textarea
                  rows={4}
                  value={selectedItem.description || ''}
                  onChange={(e) => setSelectedItem({ ...selectedItem, description: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary"
                />
              </div>

              {/* Canvas object fields (Spec §4, §6-7, §13) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Object type</label>
                  <select
                    value={selectedItem.type}
                    onChange={(e) => setSelectedItem({ ...selectedItem, type: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                  >
                    {['milestone','epic','feature','release','checkpoint','note','shape','text','date','task','frame','goal','project','phase','decision','risk','event','meeting'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Shape kind</label>
                  <select
                    value={selectedItem.shapeKind || ''}
                    onChange={(e) => setSelectedItem({ ...selectedItem, shapeKind: e.target.value || undefined })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                  >
                    <option value="">—</option>
                    {['rectangle','rounded-rectangle','circle','ellipse','triangle','diamond','hexagon','parallelogram','star','cloud','document','database','server','person','folder'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {(['x','y'] as const).map((axis) => (
                  <div key={axis}>
                    <label className="block text-slate-700 font-semibold mb-1 uppercase">{axis}</label>
                    <input
                      type="number"
                      value={selectedItem.position?.[axis] ?? ''}
                      placeholder="—"
                      onChange={(e) =>
                        setSelectedItem({
                          ...selectedItem,
                          position: { ...(selectedItem.position || { x: 0, y: 0 }), [axis]: Number(e.target.value) },
                        })
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-slate-900 focus:outline-none focus:border-primary"
                    />
                  </div>
                ))}
                <div>
                  <label className="block text-slate-700 font-semibold mb-1 uppercase">W</label>
                  <input
                    type="number"
                    value={selectedItem.width ?? ''}
                    placeholder="—"
                    onChange={(e) => setSelectedItem({ ...selectedItem, width: Number(e.target.value) || undefined })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-slate-900 focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1 uppercase">H</label>
                  <input
                    type="number"
                    value={selectedItem.height ?? ''}
                    placeholder="—"
                    onChange={(e) => setSelectedItem({ ...selectedItem, height: Number(e.target.value) || undefined })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-slate-900 focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Frame ID</label>
                  <input
                    type="text"
                    value={selectedItem.frameId || ''}
                    placeholder="e.g. Q4-auth"
                    onChange={(e) => setSelectedItem({ ...selectedItem, frameId: e.target.value || undefined })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="flex items-end gap-4 pb-2">
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={!!selectedItem.locked}
                      onChange={(e) => setSelectedItem({ ...selectedItem, locked: e.target.checked })}
                      className="accent-[#2563EB]"
                    />
                    Locked
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={!!selectedItem.hidden}
                      onChange={(e) => setSelectedItem({ ...selectedItem, hidden: e.target.checked })}
                      className="accent-[#2563EB]"
                    />
                    Hidden
                  </label>
                </div>
              </div>

              {/* Live task link (Spec §11-12) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="font-bold text-slate-700">Task link</div>
                {selectedItem.linkedTaskId ? (
                  <div className="text-emerald-700 font-semibold">Linked task: {selectedItem.linkedTaskId}</div>
                ) : (
                  <div className="text-slate-500">Not linked to a task yet.</div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={actionBusy === `convert-${selectedItem.id || selectedItem._id}`}
                    onClick={() => handleConvertToTask(selectedItem.id || selectedItem._id)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold transition disabled:opacity-50"
                  >
                    Convert to task
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy === `dup-${selectedItem.id || selectedItem._id}`}
                    onClick={() => handleDuplicateItem(selectedItem.id || selectedItem._id)}
                    className="px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-lg font-semibold text-slate-700 transition disabled:opacity-50"
                  >
                    Duplicate
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleDeleteItem(selectedItem.id || selectedItem._id)}
                className="text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleUpdateItem(selectedItem.id || selectedItem._id, {
                    title: selectedItem.title,
                    description: selectedItem.description,
                    status: selectedItem.status,
                    laneId: selectedItem.laneId,
                    progress: selectedItem.progress,
                    type: selectedItem.type,
                    shapeKind: selectedItem.shapeKind,
                    position: selectedItem.position,
                    width: selectedItem.width,
                    height: selectedItem.height,
                    frameId: selectedItem.frameId ?? null,
                    locked: selectedItem.locked,
                    hidden: selectedItem.hidden,
                  })
                }
                className="px-5 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl font-semibold shadow-md transition"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Undo toast — 30s window after an item change */}
      {lastUndo && Date.now() - lastUndo.at <= 30000 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-black text-xs font-semibold rounded-xl pl-4 pr-2 py-2 shadow-2xl">
          <span>Roadmap item updated</span>
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoBusy}
            className="px-3 py-1.5 bg-white/15 hover:bg-white/25 disabled:opacity-40 rounded-lg transition"
          >
            {undoBusy ? 'Undoing…' : 'Undo (⌘Z)'}
          </button>
        </div>
      )}

      {/* ---------------- MODAL: SHARE ROADMAP ---------------- */}
      {shareModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-4 text-slate-900 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold">Public Share Link</h3>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-slate-500">
              Anyone with this link can view this roadmap&apos;s timeline in read-only mode without logging in.
            </p>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareLink}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 select-all font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => copyToClipboard(shareLink)}
                className="px-3.5 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl font-semibold flex items-center gap-1.5 shadow-sm transition flex-shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 font-semibold rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
