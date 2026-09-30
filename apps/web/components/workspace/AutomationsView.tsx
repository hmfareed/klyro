'use client';

import React, { useState, useEffect } from 'react';
import {
  Zap,
  Plus,
  Play,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  ExternalLink,
  Layers,
  Sparkles,
  GitPullRequest,
  CheckSquare,
  AlertTriangle,
  ArrowRight,
  Loader2,
  X,
  History,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Sliders,
} from 'lucide-react';
import type {
  AutomationRule,
  AutomationExecution,
  AutomationTrigger,
  AutomationActionType,
} from '@klyro/types';

interface AutomationsViewProps {
  workspaceId: string;
  projects: any[];
}

const TRIGGER_LABELS: Record<string, { label: string; icon: any; color: string }> = {
  'github.pr.merged': { label: 'PR Merged', icon: GitPullRequest, color: 'text-purple-600 bg-purple-50 border-purple-200' },
  'github.pr.opened': { label: 'PR Opened', icon: GitPullRequest, color: 'text-blue-600 bg-blue-50 border-blue-200' },
  'github.pr.closed': { label: 'PR Closed', icon: GitPullRequest, color: 'text-slate-600 bg-slate-50 border-slate-200' },
  'task.created': { label: 'Task Created', icon: CheckSquare, color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  'task.status_changed': { label: 'Status Changed', icon: Layers, color: 'text-amber-600 bg-amber-50 border-amber-200' },
  'task.priority_changed': { label: 'Priority Changed', icon: AlertTriangle, color: 'text-rose-600 bg-rose-50 border-rose-200' },
  'task.completed': { label: 'Task Completed', icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  'task.overdue': { label: 'Task Overdue', icon: Clock, color: 'text-red-600 bg-red-50 border-red-200' },
  'meeting.action_item_created': { label: 'Meeting Action Item', icon: Zap, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
};

export function AutomationsView({ workspaceId, projects }: AutomationsViewProps) {
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [executions, setExecutions] = useState<AutomationExecution[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'rules' | 'history'>('rules');
  const [seeding, setSeeding] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form State
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formTrigger, setFormTrigger] = useState<AutomationTrigger>('github.pr.merged');
  const [formProjectId, setFormProjectId] = useState<string>('');
  const [formActionType, setFormActionType] = useState<AutomationActionType>('update_task_status');
  const [formActionStatus, setFormActionStatus] = useState<string>('done');
  const [formActionComment, setFormActionComment] = useState<string>('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, [workspaceId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [rRes, eRes] = await Promise.all([
        fetch(`/api/v1/workspaces/${workspaceId}/automations`),
        fetch(`/api/v1/workspaces/${workspaceId}/automations/executions`),
      ]);
      if (rRes.ok) {
        const j = await rRes.json();
        setRules(j.data || []);
      }
      if (eRes.ok) {
        const j = await eRes.json();
        setExecutions(j.data || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (ruleId: string, currentEnabled: boolean) => {
    setRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, enabled: !currentEnabled } : r))
    );
    try {
      await fetch(`/api/v1/workspaces/${workspaceId}/automations/${ruleId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !currentEnabled }),
      });
    } catch {
      // revert
      setRules((prev) =>
        prev.map((r) => (r.id === ruleId ? { ...r, enabled: currentEnabled } : r))
      );
    }
  };

  const handleDelete = async (ruleId: string) => {
    if (!confirm('Are you sure you want to delete this automation rule?')) return;
    setRules((prev) => prev.filter((r) => r.id !== ruleId));
    try {
      await fetch(`/api/v1/workspaces/${workspaceId}/automations/${ruleId}`, {
        method: 'DELETE',
      });
    } catch {
      loadData();
    }
  };

  const handleSeedPresets = async () => {
    try {
      setSeeding(true);
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/automations/presets`, {
        method: 'POST',
      });
      if (res.ok) {
        await loadData();
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    setFormSubmitting(true);
    try {
      const actions: any[] = [];
      if (formActionType === 'update_task_status') {
        actions.push({
          type: 'update_task_status',
          params: { status: formActionStatus },
        });
      } else if (formActionType === 'add_comment') {
        actions.push({
          type: 'add_comment',
          params: { body: formActionComment || 'Automated update applied.' },
        });
      } else if (formActionType === 'send_notification') {
        actions.push({
          type: 'send_notification',
          params: { title: formName, body: formDescription || 'Automation trigger executed.' },
        });
      }

      const payload = {
        name: formName.trim(),
        description: formDescription.trim(),
        trigger: formTrigger,
        projectId: formProjectId || undefined,
        actions,
        enabled: true,
      };

      const res = await fetch(`/api/v1/workspaces/${workspaceId}/automations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setShowCreateModal(false);
        setFormName('');
        setFormDescription('');
        setFormActionComment('');
        await loadData();
      }
    } finally {
      setFormSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Automation Engine</h2>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              Operating System
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Event-driven workflows, GitHub webhook triggers, and automated status transitions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedPresets}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:border-primary/40 hover:text-primary transition shadow-sm disabled:opacity-50"
          >
            {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-amber-500" />}
            <span>Install Recommended Presets</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-primary hover:bg-primary-hover text-white shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Automation</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('rules')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'rules'
              ? 'bg-primary text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Active Rules ({rules.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'history'
              ? 'bg-primary text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Execution Log ({executions.length})</span>
        </button>
      </div>

      {/* Tab 1: Rules List */}
      {activeTab === 'rules' && (
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto mb-2" />
              <p className="text-xs text-slate-500">Loading automation rules...</p>
            </div>
          ) : rules.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <Zap className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800">No automation rules active</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Automations connect your tools and workflows together. Click below to install recommended presets like auto-completing tasks on PR merge.
              </p>
              <div className="pt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleSeedPresets}
                  disabled={seeding}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl text-xs font-semibold shadow-sm hover:bg-primary-hover transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Seed Recommended Automations</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rules.map((rule) => {
                const triggerMeta = TRIGGER_LABELS[rule.trigger] || {
                  label: rule.trigger,
                  icon: Zap,
                  color: 'text-slate-600 bg-slate-50 border-slate-200',
                };
                const TriggerIcon = triggerMeta.icon;

                return (
                  <div
                    key={rule.id}
                    className={`bg-white border rounded-2xl p-5 shadow-sm transition flex flex-col justify-between space-y-4 ${
                      rule.enabled ? 'border-slate-200' : 'border-slate-200/60 opacity-60 bg-slate-50/50'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${triggerMeta.color}`}
                          >
                            <TriggerIcon className="w-3 h-3" />
                            <span>WHEN {triggerMeta.label}</span>
                          </span>
                          {rule.projectId && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                              Project Scoped
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggle(rule.id, rule.enabled)}
                            className="text-slate-400 hover:text-slate-600 transition"
                            title={rule.enabled ? 'Pause rule' : 'Enable rule'}
                          >
                            {rule.enabled ? (
                              <ToggleRight className="w-6 h-6 text-emerald-600" />
                            ) : (
                              <ToggleLeft className="w-6 h-6 text-slate-300" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(rule.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Delete rule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <h4 className="text-sm font-bold text-slate-900">{rule.name}</h4>
                        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                          {rule.description || 'Automated event rule.'}
                        </p>
                      </div>

                      {/* Actions summary */}
                      <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-[11px] space-y-1 text-slate-600">
                        <span className="font-bold text-slate-700 block uppercase tracking-wider text-[10px]">
                          Actions:
                        </span>
                        {rule.actions.map((act, i) => (
                          <div key={i} className="flex items-center gap-1.5">
                            <ArrowRight className="w-3 h-3 text-primary shrink-0" />
                            <span className="font-medium capitalize">
                              {act.type.replace(/_/g, ' ')}
                            </span>
                            {act.params?.status && (
                              <span className="font-bold text-slate-900 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                                → {act.params.status}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-[11px] text-slate-400">
                      <span className="flex items-center gap-1 font-semibold text-slate-600">
                        <Play className="w-3 h-3 text-slate-400" />
                        <span>{rule.runCount || 0} runs</span>
                      </span>
                      <span>
                        {rule.lastRunAt ? `Last run ${new Date(rule.lastRunAt).toLocaleDateString()}` : 'Never executed'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Execution Logs */}
      {activeTab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary" />
              <span>Audit Execution History (§2.8)</span>
            </h3>
            <span className="text-xs text-slate-400 font-medium">Loop-protected & idempotent</span>
          </div>

          {executions.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Clock className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold text-slate-700">No execution logs recorded yet</p>
              <p className="text-[11px] text-slate-400">Automations will log here as events occur.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {executions.map((exec) => (
                <div key={exec.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/50 transition">
                  <div className="flex items-center gap-3">
                    {exec.status === 'success' ? (
                      <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-200">
                        <AlertCircle className="w-3.5 h-3.5" />
                      </span>
                    )}

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{exec.ruleName}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {exec.trigger}
                        </span>
                      </div>
                      {exec.error ? (
                        <p className="text-[11px] text-rose-600 mt-0.5">{exec.error}</p>
                      ) : (
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {exec.actionsExecuted?.length || 0} action(s) completed successfully
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-[11px] font-semibold text-slate-500 block">
                      {new Date(exec.executedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {exec.durationMs}ms
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create Automation Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500" />
                <span>Create Automation Rule</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRule} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Rule Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Move to In Progress when PR opened"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full text-xs text-slate-800 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Description
                </label>
                <input
                  type="text"
                  placeholder="Optional context for your team"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full text-xs text-slate-800 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    When (Trigger) *
                  </label>
                  <select
                    value={formTrigger}
                    onChange={(e) => setFormTrigger(e.target.value as AutomationTrigger)}
                    className="w-full text-xs font-semibold text-slate-800 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-primary bg-white"
                  >
                    <option value="github.pr.merged">GitHub PR Merged</option>
                    <option value="github.pr.opened">GitHub PR Opened</option>
                    <option value="github.pr.closed">GitHub PR Closed</option>
                    <option value="task.created">Task Created</option>
                    <option value="task.status_changed">Task Status Changed</option>
                    <option value="task.priority_changed">Task Priority Changed</option>
                    <option value="task.completed">Task Completed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Project Scope
                  </label>
                  <select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    className="w-full text-xs font-semibold text-slate-800 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-primary bg-white"
                  >
                    <option value="">All Projects</option>
                    {projects.map((p) => (
                      <option key={p.id || p._id} value={p.id || p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Then (Action) *
                </label>
                <select
                  value={formActionType}
                  onChange={(e) => setFormActionType(e.target.value as AutomationActionType)}
                  className="w-full text-xs font-semibold text-slate-800 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-primary bg-white"
                >
                  <option value="update_task_status">Update Task Status</option>
                  <option value="add_comment">Add Automated Comment</option>
                  <option value="send_notification">Send Notification</option>
                </select>
              </div>

              {formActionType === 'update_task_status' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Target Status
                  </label>
                  <select
                    value={formActionStatus}
                    onChange={(e) => setFormActionStatus(e.target.value)}
                    className="w-full text-xs font-semibold text-slate-800 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-primary bg-white capitalize"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              )}

              {formActionType === 'add_comment' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Comment Content
                  </label>
                  <textarea
                    rows={2}
                    value={formActionComment}
                    onChange={(e) => setFormActionComment(e.target.value)}
                    placeholder="e.g. Automated: PR merged successfully."
                    className="w-full text-xs text-slate-800 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-primary"
                  />
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-primary hover:bg-primary-hover disabled:opacity-50 shadow-md transition flex items-center gap-1.5"
                >
                  {formSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Automation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
