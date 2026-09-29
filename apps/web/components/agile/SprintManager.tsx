'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  SprintResponse,
  SprintBurndownResponse,
  ProjectVelocityResponse,
  SprintStatus,
} from '@klyro/types';
import {
  Play,
  CheckCircle2,
  Plus,
  Flame,
  TrendingUp,
  Calendar,
  Layers,
  ChevronRight,
  Clock,
  AlertCircle,
  BarChart3,
  X,
  ArrowRight,
  Check,
  Hash,
} from 'lucide-react';

interface SprintManagerProps {
  projectId: string;
  projectName?: string;
}

interface AgileTask {
  id: string;
  title: string;
  status: string;
  priority: string;
  storyPoints?: number;
  sprintId?: string | null;
  assignees?: Array<{ id: string; name: string; avatarUrl?: string }>;
}

export function SprintManager({ projectId, projectName = 'Project' }: SprintManagerProps) {
  const [sprints, setSprints] = useState<SprintResponse[]>([]);
  const [selectedSprintId, setSelectedSprintId] = useState<string | null>(null);
  const [burndown, setBurndown] = useState<SprintBurndownResponse | null>(null);
  const [velocity, setVelocity] = useState<ProjectVelocityResponse | null>(null);
  const [sprintTasks, setSprintTasks] = useState<AgileTask[]>([]);
  const [backlogTasks, setBacklogTasks] = useState<AgileTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'board' | 'burndown' | 'velocity' | 'backlog'>('board');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showStartModal, setShowStartModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);

  // Form states
  const [newSprintName, setNewSprintName] = useState('');
  const [newSprintGoal, setNewSprintGoal] = useState('');
  const [newSprintWeeks, setNewSprintWeeks] = useState(2);
  const [completeMoveTarget, setCompleteMoveTarget] = useState<'backlog' | string>('backlog');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchSprints = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints`);
      if (!res.ok) throw new Error('Failed to load sprints');
      const data = await res.json();
      const list: SprintResponse[] = data.data || [];
      setSprints(list);

      // Auto-select active sprint, or first planned, or first available
      const active = list.find((s) => s.status === 'active');
      if (active) {
        setSelectedSprintId(active.id);
      } else if (list.length > 0 && !selectedSprintId) {
        setSelectedSprintId(list[0].id);
      }
    } catch (err: any) {
      console.error(err);
    }
  }, [projectId, selectedSprintId]);

  const fetchVelocity = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/velocity`);
      if (res.ok) {
        const data = await res.json();
        setVelocity(data.data);
      }
    } catch (err) {
      console.error(err);
    }
  }, [projectId]);

  const fetchSprintDetails = useCallback(async (sprintId: string) => {
    try {
      const [burndownRes, tasksRes] = await Promise.all([
        fetch(`/api/v1/projects/${projectId}/sprints/${sprintId}/burndown`),
        fetch(`/api/v1/projects/${projectId}/tasks?sprintId=${sprintId}`),
      ]);

      if (burndownRes.ok) {
        const bData = await burndownRes.json();
        setBurndown(bData.data);
      }

      if (tasksRes.ok) {
        const tData = await tasksRes.json();
        setSprintTasks(tData.data || []);
      }
    } catch (err) {
      console.error(err);
    }
  }, [projectId]);

  const fetchBacklog = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/tasks?noSprint=true`);
      if (res.ok) {
        const data = await res.json();
        setBacklogTasks(data.data || []);
      }
    } catch (err) {
      console.error(err);
    }
  }, [projectId]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchSprints(), fetchVelocity(), fetchBacklog()]).finally(() => setLoading(false));
  }, [fetchSprints, fetchVelocity, fetchBacklog]);

  useEffect(() => {
    if (selectedSprintId) {
      fetchSprintDetails(selectedSprintId);
    }
  }, [selectedSprintId, fetchSprintDetails]);

  const currentSprint = sprints.find((s) => s.id === selectedSprintId) || sprints[0];
  const activeSprint = sprints.find((s) => s.status === 'active');

  const handleCreateSprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSprintName.trim()) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    const now = new Date();
    const end = new Date(now.getTime() + newSprintWeeks * 7 * 24 * 60 * 60 * 1000);

    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newSprintName.trim(),
          goal: newSprintGoal.trim(),
          startDate: now.toISOString(),
          endDate: end.toISOString(),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to create sprint');
      }

      const created = await res.json();
      setShowCreateModal(false);
      setNewSprintName('');
      setNewSprintGoal('');
      await fetchSprints();
      setSelectedSprintId(created.data.id);
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartSprint = async () => {
    if (!selectedSprintId) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints/${selectedSprintId}/start`, {
        method: 'POST',
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to start sprint');
      }

      setShowStartModal(false);
      await fetchSprints();
      await fetchSprintDetails(selectedSprintId);
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteSprint = async () => {
    if (!selectedSprintId) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints/${selectedSprintId}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moveRemainingTo: completeMoveTarget }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to complete sprint');
      }

      setShowCompleteModal(false);
      await fetchSprints();
      await fetchVelocity();
      await fetchBacklog();
      if (selectedSprintId) await fetchSprintDetails(selectedSprintId);
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddTaskToSprint = async (taskId: string) => {
    if (!selectedSprintId) return;
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints/${selectedSprintId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskIds: [taskId] }),
      });
      if (res.ok) {
        await Promise.all([fetchSprintDetails(selectedSprintId), fetchBacklog(), fetchSprints()]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRemoveTaskFromSprint = async (taskId: string) => {
    if (!selectedSprintId) return;
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints/${selectedSprintId}/tasks`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskIds: [taskId] }),
      });
      if (res.ok) {
        await Promise.all([fetchSprintDetails(selectedSprintId), fetchBacklog(), fetchSprints()]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateStoryPoints = async (taskId: string, points: number) => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyPoints: points }),
      });
      if (res.ok && selectedSprintId) {
        await fetchSprintDetails(selectedSprintId);
        await fetchSprints();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Group sprint tasks by column
  const todoTasks = sprintTasks.filter((t) => t.status === 'todo' || t.status === 'backlog');
  const inProgressTasks = sprintTasks.filter((t) => t.status === 'in_progress' || t.status === 'review');
  const doneTasks = sprintTasks.filter((t) => t.status === 'done');

  const totalPoints = currentSprint?.totalStoryPoints || 0;
  const completedPoints = currentSprint?.completedStoryPoints || 0;
  const progressPercent = totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0;

  return (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100 rounded-xl border border-slate-800 shadow-2xl overflow-hidden">
      {/* Agile Header */}
      <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Flame className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-white tracking-tight">
                {currentSprint ? currentSprint.name : 'Sprints & Agile'}
              </h2>
              {currentSprint && (
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-medium border ${
                    currentSprint.status === 'active'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      : currentSprint.status === 'completed'
                      ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  {currentSprint.status.toUpperCase()}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {currentSprint?.goal || 'Plan, track velocity, and manage agile team delivery.'}
            </p>
          </div>
        </div>

        {/* Sprint Selector & Actions */}
        <div className="flex items-center gap-2">
          {sprints.length > 0 && (
            <select
              value={selectedSprintId || ''}
              onChange={(e) => setSelectedSprintId(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-xs text-slate-200 rounded-lg px-3 py-2 outline-none focus:border-indigo-500"
            >
              {sprints.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.status})
                </option>
              ))}
            </select>
          )}

          {currentSprint?.status === 'planned' && (
            <button
              onClick={() => setShowStartModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg shadow-sm transition"
            >
              <Play className="w-3.5 h-3.5" />
              Start Sprint
            </button>
          )}

          {currentSprint?.status === 'active' && (
            <button
              onClick={() => setShowCompleteModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg shadow-sm transition"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Complete Sprint
            </button>
          )}

          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium rounded-lg transition"
          >
            <Plus className="w-3.5 h-3.5" />
            New Sprint
          </button>
        </div>
      </div>

      {/* Sprint Metrics Bar */}
      {currentSprint && (
        <div className="px-6 py-3 bg-slate-900/60 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Total Points:</span>
              <span className="font-semibold text-white px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
                {totalPoints} pts
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Completed:</span>
              <span className="font-semibold text-emerald-400 px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-800/40">
                {completedPoints} pts ({progressPercent}%)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Tasks:</span>
              <span className="text-slate-200">
                {currentSprint.completedTaskCount} / {currentSprint.taskCount} done
              </span>
            </div>
          </div>

          {/* Progress bar */}
          <div className="flex items-center gap-3 w-64">
            <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 transition-all duration-500 rounded-full"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="text-slate-400 text-xs font-mono">{progressPercent}%</span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 px-6 pt-3 border-b border-slate-800 bg-slate-950/30">
        <button
          onClick={() => setActiveTab('board')}
          className={`px-4 py-2 text-xs font-medium border-b-2 flex items-center gap-2 transition ${
            activeTab === 'board'
              ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Active Board
        </button>
        <button
          onClick={() => setActiveTab('burndown')}
          className={`px-4 py-2 text-xs font-medium border-b-2 flex items-center gap-2 transition ${
            activeTab === 'burndown'
              ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          Burndown Chart
        </button>
        <button
          onClick={() => setActiveTab('velocity')}
          className={`px-4 py-2 text-xs font-medium border-b-2 flex items-center gap-2 transition ${
            activeTab === 'velocity'
              ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          Velocity History
        </button>
        <button
          onClick={() => setActiveTab('backlog')}
          className={`px-4 py-2 text-xs font-medium border-b-2 flex items-center gap-2 transition ${
            activeTab === 'backlog'
              ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <ChevronRight className="w-3.5 h-3.5" />
          Backlog Grooming ({backlogTasks.length})
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center h-64 text-slate-500 text-sm">
            Loading sprint data...
          </div>
        ) : activeTab === 'board' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* To Do Column */}
            <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-4 flex flex-col min-h-[450px]">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
                <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">To Do</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-mono">
                  {todoTasks.length}
                </span>
              </div>
              <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
                {todoTasks.map((t) => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    onRemove={() => handleRemoveTaskFromSprint(t.id)}
                    onUpdatePoints={(pts) => handleUpdateStoryPoints(t.id, pts)}
                  />
                ))}
                {todoTasks.length === 0 && (
                  <div className="text-center py-10 text-xs text-slate-600">No tasks in To Do</div>
                )}
              </div>
            </div>

            {/* In Progress Column */}
            <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-4 flex flex-col min-h-[450px]">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
                <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">In Progress</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-950/60 border border-indigo-800/40 text-indigo-300 font-mono">
                  {inProgressTasks.length}
                </span>
              </div>
              <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
                {inProgressTasks.map((t) => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    onRemove={() => handleRemoveTaskFromSprint(t.id)}
                    onUpdatePoints={(pts) => handleUpdateStoryPoints(t.id, pts)}
                  />
                ))}
                {inProgressTasks.length === 0 && (
                  <div className="text-center py-10 text-xs text-slate-600">No tasks in Progress</div>
                )}
              </div>
            </div>

            {/* Done Column */}
            <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-4 flex flex-col min-h-[450px]">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
                <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Done</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-800/40 text-emerald-300 font-mono">
                  {doneTasks.length}
                </span>
              </div>
              <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
                {doneTasks.map((t) => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    onRemove={() => handleRemoveTaskFromSprint(t.id)}
                    onUpdatePoints={(pts) => handleUpdateStoryPoints(t.id, pts)}
                  />
                ))}
                {doneTasks.length === 0 && (
                  <div className="text-center py-10 text-xs text-slate-600">No completed tasks yet</div>
                )}
              </div>
            </div>
          </div>
        ) : activeTab === 'burndown' ? (
          <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-sm font-semibold text-white">Sprint Burndown Chart</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Compares ideal guideline vs. actual story points remaining day-by-day.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-0.5 bg-slate-500 border-b border-dashed border-slate-400" />
                  <span className="text-slate-400">Ideal Burndown</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-1.5 bg-indigo-500 rounded-sm" />
                  <span className="text-indigo-400 font-medium">Actual Remaining</span>
                </div>
              </div>
            </div>

            {burndown && burndown.points.length > 0 ? (
              <BurndownSvgChart data={burndown} />
            ) : (
              <div className="h-64 flex items-center justify-center text-xs text-slate-600">
                No burndown data recorded for this sprint yet.
              </div>
            )}
          </div>
        ) : activeTab === 'velocity' ? (
          <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-sm font-semibold text-white">Team Velocity Trends</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Story points committed vs. delivered across recent sprints.
                </p>
              </div>
              {velocity && (
                <div className="px-3 py-1.5 bg-indigo-950/50 border border-indigo-800/40 rounded-lg text-xs">
                  <span className="text-slate-400">Avg Velocity: </span>
                  <span className="font-bold text-indigo-400">{velocity.averageVelocity} pts / sprint</span>
                </div>
              )}
            </div>

            {velocity && velocity.sprintHistory.length > 0 ? (
              <div className="space-y-4">
                {velocity.sprintHistory.map((v) => (
                  <div key={v.sprintId} className="p-4 bg-slate-900 border border-slate-800 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-200">{v.name}</span>
                      <span className="text-xs text-slate-400">
                        {v.pointsCompleted} / {v.pointsCommitted} pts completed
                      </span>
                    </div>
                    <div className="h-3 bg-slate-800 rounded-full overflow-hidden flex">
                      <div
                        className="bg-emerald-500 h-full rounded-full transition-all"
                        style={{
                          width: `${
                            v.pointsCommitted > 0
                              ? Math.min(100, Math.round((v.pointsCompleted / v.pointsCommitted) * 100))
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-48 flex items-center justify-center text-xs text-slate-600">
                Complete at least one sprint to track historical velocity.
              </div>
            )}
          </div>
        ) : (
          /* Backlog Grooming Tab */
          <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Backlog Grooming</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Assign unparented tasks into {currentSprint?.name || 'the sprint'} and estimate story points.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {backlogTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between p-3 bg-slate-900 border border-slate-800 rounded-lg hover:border-slate-700 transition"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono uppercase">
                      {t.priority}
                    </span>
                    <span className="text-xs text-slate-200 font-medium">{t.title}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Hash className="w-3.5 h-3.5 text-slate-500" />
                      <input
                        type="number"
                        min="0"
                        max="100"
                        defaultValue={t.storyPoints || 0}
                        onBlur={(e) => handleUpdateStoryPoints(t.id, parseInt(e.target.value) || 0)}
                        className="w-14 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-center text-xs text-slate-200 outline-none focus:border-indigo-500"
                      />
                      <span>pts</span>
                    </div>

                    <button
                      onClick={() => handleAddTaskToSprint(t.id)}
                      className="flex items-center gap-1 px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded transition"
                    >
                      <Plus className="w-3 h-3" />
                      Add to Sprint
                    </button>
                  </div>
                </div>
              ))}

              {backlogTasks.length === 0 && (
                <div className="text-center py-12 text-xs text-slate-600">
                  Backlog is clean! All tasks are assigned to sprints.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create Sprint Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-white">Create New Sprint</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSprint} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Sprint Name</label>
                <input
                  type="text"
                  required
                  placeholder="Sprint 1 - Core Flow"
                  value={newSprintName}
                  onChange={(e) => setNewSprintName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Sprint Goal</label>
                <textarea
                  rows={3}
                  placeholder="What is the key objective of this sprint?"
                  value={newSprintGoal}
                  onChange={(e) => setNewSprintGoal(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Duration</label>
                <select
                  value={newSprintWeeks}
                  onChange={(e) => setNewSprintWeeks(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
                >
                  <option value={1}>1 Week</option>
                  <option value={2}>2 Weeks (Standard)</option>
                  <option value={3}>3 Weeks</option>
                  <option value={4}>4 Weeks</option>
                </select>
              </div>

              {errorMessage && (
                <div className="p-2.5 bg-rose-950/40 border border-rose-800/50 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg shadow-sm transition disabled:opacity-50"
                >
                  {isSubmitting ? 'Creating...' : 'Create Sprint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Start Sprint Modal */}
      {showStartModal && currentSprint && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-white mb-2">Start {currentSprint.name}</h3>
            <p className="text-xs text-slate-400 mb-4">
              Starting this sprint will lock in the committed story points ({totalPoints} pts) and initiate burndown tracking.
            </p>

            {errorMessage && (
              <div className="p-2.5 mb-4 bg-rose-950/40 border border-rose-800/50 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowStartModal(false)}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStartSprint}
                disabled={isSubmitting}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg shadow-sm transition disabled:opacity-50"
              >
                {isSubmitting ? 'Starting...' : 'Confirm & Start'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Complete Sprint Modal */}
      {showCompleteModal && currentSprint && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-white mb-2">Complete {currentSprint.name}</h3>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg mb-4 text-xs space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Completed story points:</span>
                <span className="font-semibold text-emerald-400">{completedPoints} pts</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Incomplete tasks:</span>
                <span className="font-semibold text-amber-400">
                  {sprintTasks.filter((t) => t.status !== 'done').length} tasks
                </span>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Where should incomplete tasks move?
              </label>
              <select
                value={completeMoveTarget}
                onChange={(e) => setCompleteMoveTarget(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
              >
                <option value="backlog">Move to Backlog</option>
                {sprints
                  .filter((s) => s.status === 'planned' && s.id !== currentSprint.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      Move to {s.name}
                    </option>
                  ))}
              </select>
            </div>

            {errorMessage && (
              <div className="p-2.5 mb-4 bg-rose-950/40 border border-rose-800/50 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCompleteModal(false)}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCompleteSprint}
                disabled={isSubmitting}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg shadow-sm transition disabled:opacity-50"
              >
                {isSubmitting ? 'Completing...' : 'Complete Sprint'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TaskCard({
  task,
  onRemove,
  onUpdatePoints,
}: {
  task: AgileTask;
  onRemove: () => void;
  onUpdatePoints: (pts: number) => void;
}) {
  return (
    <div className="p-3 bg-slate-900 border border-slate-850 hover:border-slate-700 rounded-lg shadow-sm transition group">
      <div className="flex items-start justify-between gap-2 mb-2">
        <h4 className="text-xs font-medium text-slate-200 line-clamp-2">{task.title}</h4>
        <button
          onClick={onRemove}
          title="Move back to backlog"
          className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-slate-300 transition text-xs"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/60">
        <span
          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
            task.priority === 'urgent'
              ? 'bg-rose-950/60 text-rose-400 border border-rose-800/40'
              : task.priority === 'high'
              ? 'bg-amber-950/60 text-amber-400 border border-amber-800/40'
              : 'bg-slate-800 text-slate-400'
          }`}
        >
          {task.priority}
        </span>

        <div className="flex items-center gap-1.5 text-slate-400">
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-950/40 border border-indigo-800/30 text-indigo-300">
            {task.storyPoints || 0} pts
          </span>
        </div>
      </div>
    </div>
  );
}

function BurndownSvgChart({ data }: { data: SprintBurndownResponse }) {
  const width = 600;
  const height = 260;
  const padding = 40;

  const maxPoints = Math.max(1, data.totalPoints);
  const totalDays = Math.max(1, data.points.length - 1);

  const getX = (index: number) => padding + (index / totalDays) * (width - padding * 2);
  const getY = (val: number) => height - padding - (val / maxPoints) * (height - padding * 2);

  // Build ideal path
  const idealPointsPath = data.points.map((p, i) => `${getX(i)},${getY(p.idealPoints)}`).join(' L ');

  // Build actual path
  const actualPointsPath = data.points.map((p, i) => `${getX(i)},${getY(p.actualPoints)}`).join(' L ');

  // Area path for gradient
  const areaPath = `M ${getX(0)},${getY(data.points[0].actualPoints)} L ${actualPointsPath} L ${getX(
    totalDays
  )},${height - padding} L ${getX(0)},${height - padding} Z`;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-2xl mx-auto overflow-visible">
        <defs>
          <linearGradient id="burndownGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = height - padding - ratio * (height - padding * 2);
          const val = Math.round(ratio * maxPoints);
          return (
            <g key={ratio}>
              <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="#334155" strokeDasharray="3 3" />
              <text x={padding - 8} y={y + 3} textAnchor="end" className="text-[10px] fill-slate-500 font-mono">
                {val}
              </text>
            </g>
          );
        })}

        {/* Area fill under actual line */}
        <path d={areaPath} fill="url(#burndownGrad)" />

        {/* Ideal Burndown Line (Dashed) */}
        <path d={`M ${idealPointsPath}`} fill="none" stroke="#64748b" strokeWidth="2" strokeDasharray="4 4" />

        {/* Actual Burndown Line (Solid Indigo) */}
        <path d={`M ${actualPointsPath}`} fill="none" stroke="#6366f1" strokeWidth="2.5" />

        {/* Points on Actual Line */}
        {data.points.map((p, i) => (
          <circle
            key={i}
            cx={getX(i)}
            cy={getY(p.actualPoints)}
            r="3.5"
            className="fill-indigo-500 stroke-slate-900 stroke-2 hover:r-5 transition-all cursor-pointer"
          >
            <title>{`Day ${p.dayNumber}: ${p.actualPoints} pts remaining`}</title>
          </circle>
        ))}

        {/* X Axis Labels */}
        {data.points.map((p, i) => {
          if (totalDays > 7 && i % 2 !== 0 && i !== totalDays) return null;
          return (
            <text
              key={i}
              x={getX(i)}
              y={height - padding + 18}
              textAnchor="middle"
              className="text-[10px] fill-slate-500 font-mono"
            >
              D{p.dayNumber}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
