'use client';

import React, { useState, useEffect } from 'react';
import {
  Flag,
  Plus,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FolderKanban,
  MoreVertical,
  Trash2,
  Edit2,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  Search,
  X,
  Loader2,
} from 'lucide-react';

interface MilestoneItem {
  id: string;
  projectId: string;
  projectName?: string;
  projectKey?: string;
  projectColor?: string;
  title: string;
  description?: string;
  dueDate?: string;
  status: string;
  completedAt?: string;
  progress: {
    total: number;
    done: number;
    percent: number;
    isOverdue: boolean;
  };
}

interface MilestonesViewProps {
  workspaceId: string;
  projects: any[];
  onSelectTask?: (task: any) => void;
  onRefreshTasks?: () => void;
}

export function MilestonesView({
  workspaceId,
  projects,
  onSelectTask,
  onRefreshTasks,
}: MilestonesViewProps) {
  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProjectFilter, setSelectedProjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'overdue'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedMilestones, setExpandedMilestones] = useState<Set<string>>(new Set());
  const [milestoneTasks, setMilestoneTasks] = useState<Record<string, any[]>>({});
  const [loadingTasksFor, setLoadingTasksFor] = useState<string | null>(null);

  // Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editMilestone, setEditMilestone] = useState<MilestoneItem | null>(null);
  const [modalForm, setModalForm] = useState({
    projectId: projects[0]?.id || projects[0]?._id || '',
    title: '',
    description: '',
    dueDate: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchMilestones();
  }, [workspaceId]);

  const fetchMilestones = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/milestones`);
      if (res.ok) {
        const json = await res.json();
        setMilestones(json.data || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = async (mid: string, projectId: string) => {
    const next = new Set(expandedMilestones);
    if (next.has(mid)) {
      next.delete(mid);
      setExpandedMilestones(next);
      return;
    }

    next.add(mid);
    setExpandedMilestones(next);

    // Fetch tasks if not already cached
    if (!milestoneTasks[mid]) {
      try {
        setLoadingTasksFor(mid);
        const res = await fetch(`/api/v1/projects/${projectId}/milestones/${mid}`);
        if (res.ok) {
          const json = await res.json();
          setMilestoneTasks((prev) => ({ ...prev, [mid]: json.data?.tasks || [] }));
        }
      } catch {
        // ignore
      } finally {
        setLoadingTasksFor(null);
      }
    }
  };

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalForm.title.trim() || !modalForm.projectId) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      if (editMilestone) {
        const res = await fetch(
          `/api/v1/projects/${editMilestone.projectId}/milestones/${editMilestone.id}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: modalForm.title.trim(),
              description: modalForm.description.trim(),
              dueDate: modalForm.dueDate || undefined,
            }),
          }
        );
        if (!res.ok) {
          const j = await res.json();
          throw new Error(j.error || 'Failed to update milestone');
        }
      } else {
        const res = await fetch(`/api/v1/projects/${modalForm.projectId}/milestones`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: modalForm.title.trim(),
            description: modalForm.description.trim(),
            dueDate: modalForm.dueDate || undefined,
          }),
        });
        if (!res.ok) {
          const j = await res.json();
          throw new Error(j.error || 'Failed to create milestone');
        }
      }

      setShowCreateModal(false);
      setEditMilestone(null);
      setModalForm({
        projectId: projects[0]?.id || projects[0]?._id || '',
        title: '',
        description: '',
        dueDate: '',
      });
      fetchMilestones();
    } catch (err: any) {
      setErrorMsg(err.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (m: MilestoneItem) => {
    if (!confirm(`Delete milestone "${m.title}"? Linked tasks will not be deleted.`)) return;

    try {
      const res = await fetch(`/api/v1/projects/${m.projectId}/milestones/${m.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setMilestones((prev) => prev.filter((item) => item.id !== m.id));
      }
    } catch {
      // ignore
    }
  };

  const handleToggleComplete = async (m: MilestoneItem) => {
    const nextStatus = m.status === 'completed' ? 'open' : 'completed';
    try {
      const res = await fetch(`/api/v1/projects/${m.projectId}/milestones/${m.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        fetchMilestones();
      }
    } catch {
      // ignore
    }
  };

  // Filtering
  const filteredMilestones = milestones.filter((m) => {
    if (selectedProjectFilter !== 'all' && m.projectId !== selectedProjectFilter) {
      return false;
    }
    if (statusFilter === 'active' && m.status === 'completed') return false;
    if (statusFilter === 'completed' && m.status !== 'completed') return false;
    if (statusFilter === 'overdue' && !m.progress?.isOverdue) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return (
        m.title.toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q) ||
        (m.projectName || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Header & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Flag className="w-5 h-5 text-primary" />
            <span>Milestones</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Track major project releases, deadlines, and delivery targets.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditMilestone(null);
            setModalForm({
              projectId: projects[0]?.id || projects[0]?._id || '',
              title: '',
              description: '',
              dueDate: '',
            });
            setShowCreateModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-xs transition"
        >
          <Plus className="w-4 h-4" />
          <span>New Milestone</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 border border-slate-200/80 rounded-2xl shadow-xs">
        {/* Status filter tabs */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          {[
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'completed', label: 'Completed' },
            { id: 'overdue', label: 'Overdue' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg transition ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Project Selector & Search */}
        <div className="flex items-center gap-2 flex-1 sm:justify-end">
          <select
            value={selectedProjectFilter}
            onChange={(e) => setSelectedProjectFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 font-semibold focus:outline-none focus:border-primary max-w-[180px]"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id || p._id} value={p.id || p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:max-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search milestones…"
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-slate-800 focus:outline-none focus:border-primary"
            />
          </div>
        </div>
      </div>

      {/* Milestones Cards Grid / List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-44 bg-slate-100 animate-pulse rounded-2xl" />
          <div className="h-44 bg-slate-100 animate-pulse rounded-2xl" />
        </div>
      ) : filteredMilestones.length === 0 ? (
        <div className="text-center py-16 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-primary flex items-center justify-center mx-auto mb-3">
            <Flag className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">No milestones found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
            {searchQuery || statusFilter !== 'all' || selectedProjectFilter !== 'all'
              ? 'Try changing your filters or search keywords.'
              : 'Create your first milestone to track progress toward major releases and deliverables.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMilestones.map((m) => {
            const isCompleted = m.status === 'completed';
            const isOverdue = m.progress?.isOverdue;
            // milestones.md lifecycle: At risk when due in <7 days with progress
            // behind (open tasks >30%) — derived signal, lead can override by completing.
            const dueInMs = m.dueDate ? +new Date(m.dueDate) - Date.now() : NaN;
            const pct = m.progress?.percent ?? 0;
            const total = m.progress?.total ?? 0;
            const done = m.progress?.done ?? 0;
            const openRatio = total > 0 ? (total - done) / total : 0;
            const isAtRisk =
              !isCompleted &&
              !isOverdue &&
              Number.isFinite(dueInMs) &&
              dueInMs >= 0 &&
              dueInMs < 7 * 86400000 &&
              openRatio > 0.3;
            const isExpanded = expandedMilestones.has(m.id);
            const tasksList = milestoneTasks[m.id] || [];

            return (
              <div
                key={m.id}
                className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-slate-300 transition"
              >
                {/* Milestone Card Top Row */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Project Badge */}
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border flex items-center gap-1"
                        style={{
                          backgroundColor: `${m.projectColor || '#2563EB'}15`,
                          borderColor: `${m.projectColor || '#2563EB'}40`,
                          color: m.projectColor || '#2563EB',
                        }}
                      >
                        <FolderKanban className="w-3 h-3" />
                        <span>{m.projectName || 'Project'}</span>
                      </span>

                      {/* Status Pill */}
                      {isCompleted ? (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Completed</span>
                        </span>
                      ) : isOverdue ? (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Overdue</span>
                        </span>
                      ) : isAtRisk ? (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1" title={`Due soon with ${Math.round(openRatio * 100)}% of tasks still open`}>
                          <AlertTriangle className="w-3 h-3" />
                          <span>At risk</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>In Progress</span>
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-slate-900">{m.title}</h3>
                    {m.description && (
                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        {m.description}
                      </p>
                    )}
                  </div>

                  {/* Right Actions & Due Date */}
                  <div className="flex items-center gap-3 self-end sm:self-start">
                    {m.dueDate && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-100">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {new Date(m.dueDate).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleComplete(m)}
                        className={`p-1.5 rounded-lg border transition ${
                          isCompleted
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-white text-slate-400 border-slate-200 hover:text-emerald-600 hover:border-emerald-200'
                        }`}
                        title={isCompleted ? 'Mark as active' : 'Mark as complete'}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditMilestone(m);
                          setModalForm({
                            projectId: m.projectId,
                            title: m.title,
                            description: m.description || '',
                            dueDate: m.dueDate ? new Date(m.dueDate).toISOString().slice(0, 10) : '',
                          });
                          setShowCreateModal(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                        title="Edit milestone"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(m)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Delete milestone"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Progress Bar & Stats */}
                <div className="space-y-1.5 bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      {m.progress?.done || 0} of {m.progress?.total || 0} tasks completed
                    </span>
                    <span className="font-bold text-primary">{m.progress?.percent || 0}%</span>
                  </div>

                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 rounded-full ${
                        isCompleted ? 'bg-emerald-500' : isOverdue ? 'bg-amber-500' : 'bg-primary'
                      }`}
                      style={{ width: `${m.progress?.percent || 0}%` }}
                    />
                  </div>
                </div>

                {/* Expandable tasks list trigger */}
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => toggleExpand(m.id, m.projectId)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-primary transition"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                    <span>
                      {isExpanded ? 'Hide' : 'View'} tasks ({m.progress?.total || 0})
                    </span>
                  </button>
                </div>

                {/* Expanded Tasks List */}
                {isExpanded && (
                  <div className="mt-3 space-y-2 pt-2 border-t border-slate-100 animate-in fade-in duration-150">
                    {loadingTasksFor === m.id ? (
                      <div className="flex items-center justify-center py-4 text-xs text-slate-400 gap-1.5">
                        <Loader2 className="w-4 h-4 animate-spin text-primary" />
                        <span>Loading linked tasks…</span>
                      </div>
                    ) : tasksList.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-2">
                        No tasks currently assigned to this milestone. Open a task to assign it here.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {tasksList.map((t: any) => {
                          const isDone = t.status === 'done';
                          return (
                            <div
                              key={t.id || t._id}
                              onClick={() => onSelectTask?.(t)}
                              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 hover:border-slate-200 hover:bg-slate-100/60 cursor-pointer transition text-xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                                <CheckSquare
                                  className={`w-3.5 h-3.5 flex-shrink-0 ${
                                    isDone ? 'text-emerald-500' : 'text-slate-400'
                                  }`}
                                />
                                <span className="font-bold text-primary flex-shrink-0">
                                  {t.key || `KLY-${t.number || '0'}`}
                                </span>
                                <span
                                  className={`truncate font-medium ${
                                    isDone ? 'line-through text-slate-400' : 'text-slate-800'
                                  }`}
                                >
                                  {t.title}
                                </span>
                              </div>

                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold capitalize border ${
                                  isDone
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-white text-slate-600 border-slate-200'
                                }`}
                              >
                                {t.status}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Milestone Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Flag className="w-4 h-4 text-primary" />
                <span>{editMilestone ? 'Edit Milestone' : 'Create New Milestone'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateOrUpdate} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-2.5 text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-xl">
                  {errorMsg}
                </div>
              )}

              {/* Project Picker (only if creating) */}
              {!editMilestone && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Project
                  </label>
                  <select
                    value={modalForm.projectId}
                    onChange={(e) => setModalForm({ ...modalForm, projectId: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-primary"
                    required
                  >
                    {projects.map((p) => (
                      <option key={p.id || p._id} value={p.id || p._id}>
                        {p.name} ({p.key})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Milestone Title
                </label>
                <input
                  type="text"
                  value={modalForm.title}
                  onChange={(e) => setModalForm({ ...modalForm, title: e.target.value })}
                  placeholder="e.g. Beta Launch, v2.0 Release"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-primary focus:bg-white"
                  required
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Description (Optional)
                </label>
                <textarea
                  rows={3}
                  value={modalForm.description}
                  onChange={(e) => setModalForm({ ...modalForm, description: e.target.value })}
                  placeholder="Scope, deliverables, or success criteria…"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:border-primary focus:bg-white leading-relaxed"
                />
              </div>

              {/* Target Due Date */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Target Due Date
                </label>
                <input
                  type="date"
                  value={modalForm.dueDate}
                  onChange={(e) => setModalForm({ ...modalForm, dueDate: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-primary focus:bg-white"
                />
              </div>

              {/* Footer Actions */}
              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !modalForm.title.trim()}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-primary hover:bg-primary-hover disabled:opacity-50 transition shadow-xs flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editMilestone ? 'Save Changes' : 'Create Milestone'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
