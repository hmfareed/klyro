'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Clock,
  CheckCircle2,
  Trash2,
  MessageSquare,
  Send,
  Calendar,
  AlertCircle,
  Tag,
  User,
} from 'lucide-react';
import type { TaskPriority, TaskStatus } from '@klyro/types';
import { useAuth } from '@/lib/auth-context';
import { TaskComments } from './TaskComments';
import { TaskAttachments } from './TaskAttachments';
import { TaskDependencies } from './TaskDependencies';
import { TaskDevelopmentPanel } from './TaskDevelopmentPanel';

interface TaskDetailModalProps {
  task: any | null;
  onClose: () => void;
  onUpdate: (taskId: string, updates: Record<string, any>) => Promise<void>;
  onDelete: (taskId: string) => Promise<void>;
  onShare?: (task: any) => void;
  onDuplicate?: (taskId: string) => Promise<void>;
  onArchive?: (taskId: string, archived: boolean) => Promise<void>;
  onLeave?: (taskId: string) => Promise<void>;
}

export function TaskDetailModal({ task, onClose, onUpdate, onDelete, onShare, onDuplicate, onArchive, onLeave }: TaskDetailModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<string>('todo');
  const [priority, setPriority] = useState<string>('medium');
  const [estimateHours, setEstimateHours] = useState<number | ''>('');
  const [saving, setSaving] = useState(false);
  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [actionBusy, setActionBusy] = useState(false);
  const [milestoneId, setMilestoneId] = useState<string>('');
  const [projectMilestones, setProjectMilestones] = useState<any[]>([]);
  const { user } = useAuth();
  const currentUserId = user?.id || (user as any)?._id || '';

  useEffect(() => {
    if (task) {
      setTitle(task.title || '');
      setDescription(task.description || '');
      setStatus(task.status || 'todo');
      setPriority(task.priority || 'medium');
      setEstimateHours(task.estimateHours ?? '');
      setMilestoneId(task.milestoneId ? String(task.milestoneId) : '');
      fetchCollaborators(task.id || task._id);

      if (task.projectId) {
        fetch(`/api/v1/projects/${task.projectId}/milestones`)
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => setProjectMilestones(j?.data || []))
          .catch(() => {});
      } else {
        setProjectMilestones([]);
      }
    }
  }, [task]);

  const fetchCollaborators = async (taskId: string) => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/collaborators`);
      if (res.ok) {
        const json = await res.json();
        setCollaborators(json.data || []);
      }
    } catch {
      // Ignore
    }
  };

  const handleSave = async () => {
    if (!task) return;
    setSaving(true);
    try {
      await onUpdate(task.id || task._id, {
        title,
        description,
        status,
        priority,
        milestoneId: milestoneId ? milestoneId : null,
        estimateHours: estimateHours === '' ? undefined : Number(estimateHours),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (!task) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-primary tracking-wide uppercase">
              {task.key || `KLY-${task.number || '0'}`}
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500 font-medium">Task Details</span>
            {!task.projectId && (
              <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                Personal
              </span>
            )}
            {task.archivedAt && (
              <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                Archived
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {onShare && (
              <button
                type="button"
                onClick={() => onShare(task)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-primary hover:bg-blue-50 transition"
              >
                Share
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Title Input */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Task Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-base font-bold text-slate-900 border border-slate-200 rounded-xl px-3.5 py-2 focus:outline-none focus:border-primary"
              placeholder="What needs to be done?"
            />
          </div>

          {/* Properties Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs">
            {/* Status */}
            <div>
              <span className="text-slate-400 font-medium block mb-1">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-semibold text-slate-800 focus:outline-none focus:border-primary"
              >
                <option value="backlog">Backlog</option>
                <option value="planned">Planned</option>
                <option value="ready">Ready</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="in_review">In Review</option>
                <option value="blocked">Blocked</option>
                <option value="done">Done</option>
                <option value="canceled">Canceled</option>
              </select>
            </div>

            {/* Priority */}
            <div>
              <span className="text-slate-400 font-medium block mb-1">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-semibold text-slate-800 focus:outline-none focus:border-primary"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
                <option value="none">None</option>
              </select>
            </div>

            {/* Estimate */}
            <div>
              <span className="text-slate-400 font-medium block mb-1">Estimate (Hours)</span>
              <input
                type="number"
                min="0"
                value={estimateHours}
                onChange={(e) => setEstimateHours(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="e.g. 4"
                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-semibold text-slate-800 focus:outline-none focus:border-primary"
              />
            </div>

            {/* Due Date */}
            <div>
              <span className="text-slate-400 font-medium block mb-1">Due Date</span>
              <div className="py-1.5 font-semibold text-slate-700">
                {task.dueDate
                  ? new Date(task.dueDate).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })
                  : 'None'}
              </div>
            </div>

            {/* Milestone */}
            {task.projectId && (
              <div className="col-span-2 sm:col-span-4 border-t border-slate-200/60 pt-2.5 mt-0.5 flex items-center justify-between">
                <span className="text-slate-400 font-medium">Milestone</span>
                <select
                  value={milestoneId}
                  onChange={(e) => setMilestoneId(e.target.value)}
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:border-primary max-w-[240px]"
                >
                  <option value="">No milestone</option>
                  {projectMilestones.map((m: any) => (
                    <option key={m.id || m._id} value={m.id || m._id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Collaborators (§12, §21: source indicator) */}
          {collaborators.length > 0 && (
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
              <span className="text-slate-400 font-medium block mb-1.5 text-[11px] uppercase tracking-wide">
                Collaborators ({collaborators.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {collaborators.map((c: any) => (
                  <span
                    key={c.id || `${c.taskId}-${c.userId}`}
                    className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 capitalize"
                    title={`Source: ${c.source}`}
                  >
                    {(c.userId?.toString?.() || '').slice(-6) || 'member'} · {c.role}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Description
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs text-slate-800 border border-slate-200 rounded-xl p-3 focus:outline-none focus:border-primary leading-relaxed"
              placeholder="Add details, acceptance criteria, or context..."
            />
          </div>

          {/* Dependencies Section */}
          <div className="border-t border-slate-100 pt-5">
            <TaskDependencies
              taskId={task.id || task._id}
              workspaceId={task.workspaceId ? String(task.workspaceId) : undefined}
            />
          </div>

          {/* Development Section (Branches, Pull Requests, Commits) */}
          <div className="border-t border-slate-100 pt-5">
            <TaskDevelopmentPanel
              taskId={task.id || task._id}
              taskKey={task.key || (task.number ? `KLY-${task.number}` : undefined)}
              taskTitle={task.title}
            />
          </div>

          {/* Attachments Section */}
          <div className="border-t border-slate-100 pt-5">
            <TaskAttachments taskId={task.id || task._id} initialAttachments={task.attachments} />
          </div>

          {/* Activity / Comments Stream */}
          <TaskComments taskId={task.id || task._id} currentUserId={currentUserId} />
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={async () => {
                if (confirm('Are you sure you want to delete this task?')) {
                  await onDelete(task.id || task._id);
                  onClose();
                }
              }}
              className="flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-3 py-1.5 rounded-lg transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
            {onDuplicate && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={async () => {
                  setActionBusy(true);
                  try {
                    await onDuplicate(task.id || task._id);
                    onClose();
                  } finally {
                    setActionBusy(false);
                  }
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition"
              >
                Duplicate
              </button>
            )}
            {onArchive && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={async () => {
                  setActionBusy(true);
                  try {
                    await onArchive(task.id || task._id, !task.archivedAt);
                    onClose();
                  } finally {
                    setActionBusy(false);
                  }
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition"
              >
                {task.archivedAt ? 'Unarchive' : 'Archive'}
              </button>
            )}
            {onLeave && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={async () => {
                  if (confirm('Leave this shared task? You will lose access unless invited again.')) {
                    setActionBusy(true);
                    try {
                      await onLeave(task.id || task._id);
                      onClose();
                    } finally {
                      setActionBusy(false);
                    }
                  }
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition"
              >
                Leave
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-primary hover:bg-primary-hover disabled:opacity-50 shadow-md transition"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
