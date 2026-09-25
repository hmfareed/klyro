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
} from 'lucide-react';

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
  const [viewMode, setViewMode] = useState<'timeline' | 'board' | 'list'>('timeline');
  const [laneFilter, setLaneFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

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

  // 2. Fetch active roadmap's items
  useEffect(() => {
    if (!activeRoadmap) {
      setItems([]);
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

    loadItems();
  }, [activeRoadmap]);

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
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeRoadmap?.name || 'roadmap'}.json`;
    a.click();
    URL.revokeObjectURL(url);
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
          </div>

          {/* Export button */}
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-semibold text-slate-700 shadow-sm transition"
            title="Export JSON"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Export</span>
          </button>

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
  );
}
