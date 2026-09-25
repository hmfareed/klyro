'use client';

import React, { useState, useEffect } from 'react';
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
import { CanvasRoadmapAdapter } from './roadmap/CanvasRoadmapAdapter';

interface RoadmapViewProps {
  currentProject?: any;
  projects?: any[];
  onSelectProject?: (proj: any) => void;
  onCreateProject?: () => void;
  onAddItem?: () => void;
}

const DEFAULT_LANES = [
  { id: 'core', name: 'Core Initiatives', color: '#6366f1', badgeClass: 'bg-indigo-50 border-indigo-200 text-indigo-700' },
  { id: 'frontend', name: 'Frontend & UI', color: '#3b82f6', badgeClass: 'bg-blue-50 border-blue-200 text-blue-700' },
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

export function RoadmapView({ currentProject, projects = [], onSelectProject, onCreateProject }: RoadmapViewProps) {
  const [roadmaps, setRoadmaps] = useState<any[]>([]);
  const [activeRoadmap, setActiveRoadmap] = useState<any | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // View & Filter State
  const [viewMode, setViewMode] = useState<'timeline' | 'board' | 'list' | 'canvas'>('timeline');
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

  // Full-screen canvas workspace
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
      return;
    }

    async function loadRoadmaps() {
      try {
        setLoading(true);
        const res = await fetch(`/api/v1/projects/${projId}/roadmaps`);
        if (res.ok) {
          const json = await res.json();
          const list = json.data || [];
          setRoadmaps(list);
          if (list.length > 0) {
            setActiveRoadmap(list[0]);
          }
        }
      } catch (err) {
        console.error('Failed to load roadmaps:', err);
      } finally {
        setLoading(false);
      }
    }

    loadRoadmaps();
  }, [projId]);

  // 2. Fetch active roadmap's items (+ connections & versions for canvas engine)
  useEffect(() => {
    if (!activeRoadmap) {
      setItems([]);
      setConnections([]);
      setVersions([]);
      return;
    }
    const rmId = activeRoadmap.id || activeRoadmap._id;

    async function loadItems() {
      try {
        const res = await fetch(`/api/v1/roadmaps/${rmId}/items`);
        if (res.ok) {
          const json = await res.json();
          setItems(json.data || []);
        }
      } catch (err) {
        console.error('Failed to load roadmap items:', err);
      }
    }

    async function loadConnections() {
      try {
        const res = await fetch(`/api/v1/roadmaps/${rmId}/connections`);
        if (res.ok) {
          const json = await res.json();
          setConnections(json.data || []);
        }
      } catch (err) {
        console.error('Failed to load connections:', err);
      }
    }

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

    loadItems();
    loadConnections();
    loadVersions();
  }, [activeRoadmap]);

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

  // Update Item Handler
  const handleUpdateItem = async (itemId: string, updates: Record<string, any>) => {
    if (!activeRoadmap) return;
    const rmId = activeRoadmap.id || activeRoadmap._id;

    try {
      const res = await fetch(`/api/v1/roadmaps/${rmId}/items/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });

      if (res.ok) {
        const json = await res.json();
        setItems((prev) => prev.map((it) => ((it.id || it._id) === itemId ? json.data : it)));
        setSelectedItem(null);
      }
    } catch (err) {
      console.error('Failed to update roadmap item:', err);
    }
  };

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
      <div className="bg-white border border-[#EDF1F7] rounded-2xl p-12 text-center space-y-4 max-w-lg mx-auto mt-8 shadow-sm">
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
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50 text-xs font-semibold text-slate-700 transition"
              >
                {p.name}
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={onCreateProject}
            className="px-4 py-2 bg-[#2563EB] text-white rounded-xl text-xs font-semibold hover:bg-[#1D4ED8] transition shadow-sm"
          >
            Create Project
          </button>
        )}
      </div>
    );
  }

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
          onClose={() => setCanvasMode(false)}
        />
      )}

    <div className="space-y-6">
      {/* 1. Header & Controls */}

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
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* View mode switcher */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-0.5 shadow-sm text-xs">
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                viewMode === 'timeline' ? 'bg-[#2563EB] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                viewMode === 'board' ? 'bg-[#2563EB] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                viewMode === 'list' ? 'bg-[#2563EB] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListIcon className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('canvas')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                viewMode === 'canvas' ? 'bg-[#2563EB] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Visual canvas (infinite workspace foundation)"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Canvas</span>
            </button>
          </div>

          {/* Canvas engine status */}
          <span
            className={`text-[11px] font-semibold px-2 py-1 rounded-md border ${
              canvasStatus === 'saved'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : canvasStatus === 'saving'
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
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

          {/* Open Canvas button */}
          {activeRoadmap && (
            <button
              type="button"
              onClick={() => setCanvasMode(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-sm transition"
              title="Open infinite canvas workspace"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>Open Canvas</span>
            </button>
          )}

          {/* Add item button */}
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>

        </div>
      </div>

      {/* 2. KPI Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-[#EDF1F7] rounded-xl p-3.5 shadow-sm">
          <span className="text-[11px] font-medium text-slate-500">Total Deliverables</span>
          <div className="text-xl font-bold text-slate-900 mt-1">{totalCount}</div>
        </div>
        <div className="bg-white border border-[#EDF1F7] rounded-xl p-3.5 shadow-sm">
          <span className="text-[11px] font-medium text-amber-600">In Progress</span>
          <div className="text-xl font-bold text-amber-700 mt-1">{inProgressCount}</div>
        </div>
        <div className="bg-white border border-[#EDF1F7] rounded-xl p-3.5 shadow-sm">
          <span className="text-[11px] font-medium text-emerald-600">Completed</span>
          <div className="text-xl font-bold text-emerald-700 mt-1">{doneCount}</div>
        </div>
        <div className="bg-white border border-[#EDF1F7] rounded-xl p-3.5 shadow-sm">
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
                laneFilter === 'all' ? 'bg-[#2563EB] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Tracks
            </button>
            {DEFAULT_LANES.map((l) => (
              <button
                key={l.id}
                onClick={() => setLaneFilter(l.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  laneFilter === l.id ? 'bg-[#2563EB] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
          className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#2563EB] w-48 shadow-sm"
        />
      </div>

      {/* 4. MAIN CONTENT VIEW */}
      {viewMode === 'timeline' && (
        <div className="bg-white border border-[#EDF1F7] rounded-2xl p-6 shadow-[0_1px_3px_rgba(16,24,40,0.03)] space-y-6 overflow-x-auto">
          {/* Quarters Bar */}
          <div className="grid grid-cols-4 text-center text-xs font-bold text-slate-600 pb-3 border-b border-slate-200 min-w-[700px]">
            <div className="border-r border-slate-100">Q1 (Jan - Mar)</div>
            <div className="border-r border-slate-100">Q2 (Apr - Jun)</div>
            <div className="border-r border-slate-100">Q3 (Jul - Sep)</div>
            <div>Q4 (Oct - Dec)</div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto">
                <GitBranch className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-800">No deliverables scheduled</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Plot your team&apos;s epics, releases, and milestones across quarters to align execution.
              </p>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-semibold shadow-sm transition"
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
                                <span className="text-[10px] font-bold bg-white/20 px-1.5 py-0.5 rounded-full tabular-nums">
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
                className="bg-white border border-[#EDF1F7] rounded-2xl p-4 space-y-3 shadow-sm min-h-[300px]"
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
                      className="p-3 bg-slate-50 border border-slate-200/70 hover:border-[#2563EB] rounded-xl cursor-pointer transition shadow-xs space-y-2 group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold text-slate-800 group-hover:text-[#2563EB] line-clamp-2">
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
        <div className="bg-white border border-[#EDF1F7] rounded-2xl overflow-hidden shadow-sm divide-y divide-slate-100">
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
                      className="h-1.5 rounded-full bg-[#2563EB]"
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

      {/* 6b. CANVAS VIEW — visual workspace foundation (Spec §4) */}
      {viewMode === 'canvas' && (
        <div className="bg-white border border-[#EDF1F7] rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-slate-600">
              <Layers className="w-4 h-4 text-[#2563EB]" />
              <span className="font-semibold">Canvas</span>
              <span className="text-slate-400">
                {filteredItems.length} objects · {connections.length} connections
                {activeRoadmap?.viewport ? ` · zoom ${activeRoadmap.viewport.zoom ?? 1}x` : ''}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              Grid {activeRoadmap?.settings?.grid === false ? 'off' : 'on'} · Snap{' '}
              {activeRoadmap?.settings?.snapToGrid === false ? 'off' : 'on'} · Full infinite
              pan/zoom engine lands next — objects below already carry x/y/w/h/rotation/zIndex.
            </div>
          </div>
          <div
            className="relative overflow-auto"
            style={{
              minHeight: 480,
              backgroundColor: activeRoadmap?.settings?.background || '#F8FAFC',
              backgroundImage:
                activeRoadmap?.settings?.grid === false
                  ? 'none'
                  : 'linear-gradient(#e2e8f0 1px, transparent 1px), linear-gradient(90deg, #e2e8f0 1px, transparent 1px)',
              backgroundSize: `${activeRoadmap?.settings?.gridSize || 20}px ${activeRoadmap?.settings?.gridSize || 20}px`,
            }}
          >
            <div className="relative" style={{ width: 1400, height: 700 }}>
              {filteredItems.map((item, idx) => {
                const x = item.position?.x ?? 60 + (idx % 4) * 320;
                const y = item.position?.y ?? 60 + Math.floor(idx / 4) * 180;
                const w = item.width || 260;
                const h = item.height || 110;
                return (
                  <div
                    key={item.id || item._id}
                    onClick={() => setSelectedItem(item)}
                    className="absolute cursor-pointer group"
                    style={{
                      left: x,
                      top: y,
                      width: w,
                      minHeight: h,
                      transform: item.rotation ? `rotate(${item.rotation}deg)` : undefined,
                      zIndex: item.zIndex || 1,
                      opacity: item.hidden ? 0.35 : 1,
                    }}
                    title={`${item.type}${item.frameId ? ` · frame ${item.frameId}` : ''}${item.locked ? ' · locked' : ''}`}
                  >
                    <div
                      className="rounded-xl border shadow-sm p-3 text-xs bg-white hover:shadow-md hover:border-[#2563EB] transition"
                      style={{ borderColor: item.locked ? '#f59e0b' : undefined }}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide"
                          style={{ backgroundColor: `${item.color || '#2563EB'}1a`, color: item.color || '#2563EB' }}
                        >
                          {item.type}
                        </span>
                        {item.linkedTaskId && (
                          <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                            linked task
                          </span>
                        )}
                        {item.shapeKind && (
                          <span className="text-[10px] text-slate-500">· {item.shapeKind}</span>
                        )}
                      </div>
                      <div className="mt-1.5 font-bold text-slate-900 line-clamp-2">{item.title}</div>
                      {item.content?.text && (
                        <div className="mt-1 text-[11px] text-slate-500 line-clamp-2">{item.content.text}</div>
                      )}
                      <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                        <span>
                          ({Math.round(x)}, {Math.round(y)}) · {Math.round(w)}×{Math.round(h)}
                        </span>
                        <span className="font-semibold text-slate-600">{item.progress || 0}%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
              {filteredItems.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                  Empty canvas — add an item or create from a template.
                </div>
              )}
            </div>
          </div>
          {connections.length > 0 && (
            <div className="px-5 py-3 border-t border-slate-100 text-xs space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Connections ({connections.length})
              </div>
              {connections.slice(0, 8).map((c) => (
                <div key={c.id} className="flex items-center gap-2 text-slate-600">
                  <span className="font-mono text-[11px] truncate">{c.sourceObjectId}</span>
                  <span className="text-slate-400">—[{c.label || c.connectionType}]→</span>
                  <span className="font-mono text-[11px] truncate">{c.targetObjectId}</span>
                </div>
              ))}
              {connections.length > 8 && (
                <div className="text-[11px] text-slate-400">+ {connections.length - 8} more…</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 6c. VERSION HISTORY PANEL */}
      {showVersions && (
        <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5 shadow-sm space-y-3 text-xs">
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
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="button"
              onClick={handleCreateVersion}
              className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl font-semibold shadow-sm transition"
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
                  className="px-3 py-1.5 border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50 rounded-lg font-semibold text-slate-700 transition"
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
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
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
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Track / Lane</label>
                  <select
                    value={itemForm.laneId}
                    onChange={(e) => setItemForm((prev) => ({ ...prev, laneId: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-[#2563EB]"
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
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-[#2563EB]"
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
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Target End Date</label>
                  <input
                    type="date"
                    value={itemForm.end}
                    onChange={(e) => setItemForm((prev) => ({ ...prev, end: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-[#2563EB]"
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
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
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
                  className="px-5 py-2 rounded-xl font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] shadow-md transition"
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
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex justify-end">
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
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-900 focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Status</label>
                  <select
                    value={selectedItem.status}
                    onChange={(e) => setSelectedItem({ ...selectedItem, status: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-[#2563EB]"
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
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-[#2563EB]"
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
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              {/* Canvas object fields (Spec §4, §6-7, §13) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Object type</label>
                  <select
                    value={selectedItem.type}
                    onChange={(e) => setSelectedItem({ ...selectedItem, type: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-[#2563EB]"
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
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-[#2563EB]"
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
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-slate-900 focus:outline-none focus:border-[#2563EB]"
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
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-slate-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1 uppercase">H</label>
                  <input
                    type="number"
                    value={selectedItem.height ?? ''}
                    placeholder="—"
                    onChange={(e) => setSelectedItem({ ...selectedItem, height: Number(e.target.value) || undefined })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-slate-900 focus:outline-none focus:border-[#2563EB]"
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
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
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
                className="px-5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl font-semibold shadow-md transition"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- MODAL: SHARE ROADMAP ---------------- */}
      {shareModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-4 text-slate-900 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#2563EB]" />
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
                className="px-3.5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl font-semibold flex items-center gap-1.5 shadow-sm transition flex-shrink-0"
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
