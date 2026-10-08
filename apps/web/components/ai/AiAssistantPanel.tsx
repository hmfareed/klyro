'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  AlertCircle,
  Calendar,
  ListTodo,
  FileText,
  Copy,
  Check,
  Loader2,
  X,
  ChevronRight,
  TrendingUp,
  Tag,
  Clock,
  ArrowRight,
  MessageSquare,
  Search,
  ChevronDown,
  Folder,
  LayoutGrid,
  Users,
  Zap,
} from 'lucide-react';
import type {
  AiProjectSummaryResponse,
  AiBlockersResponse,
  AiStandupResponse,
  AiTaskBreakdownResponse,
  AiReleaseNotesResponse,
} from '@klyro/types';
import { AiChatPanel } from './AiChatPanel';
import { AiSearchPanel } from './AiSearchPanel';
import { SharkAvatar } from './SharkAvatar';

interface AiAssistantPanelProps {
  workspaceId: string;
  projectId?: string;
  onClose?: () => void;
  /** Fired after Kai confirms a meeting so parents can refresh (e.g. calendar) */
  onMeetingScheduled?: (meeting: any) => void;
}

type TabKey = 'chat' | 'search' | 'summary' | 'blockers' | 'standup' | 'breakdown' | 'writing' | 'release';

export function AiAssistantPanel({ workspaceId, projectId, onClose, onMeetingScheduled }: AiAssistantPanelProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('chat');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showRecentChats, setShowRecentChats] = useState(false);

  // ─── 1. Project Context Scope State ──────────────────────────────────────────
  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>(projectId);
  const [projects, setProjects] = useState<Array<{ id: string; name: string; key?: string }>>([]);
  const [isProjectDropdownOpen, setIsProjectDropdownOpen] = useState(false);
  const projectDropdownRef = useRef<HTMLDivElement>(null);

  // ─── 2. Project-Aware Context Awareness State ───────────────────────────────
  const [isProjectAware, setIsProjectAware] = useState(true);

  // Synchronize when parent prop changes
  useEffect(() => {
    if (projectId) {
      setSelectedProjectId(projectId);
    }
  }, [projectId]);

  // Fetch workspace projects for the switcher dropdown
  useEffect(() => {
    if (!workspaceId) return;
    let isMounted = true;
    const fetchProjects = async () => {
      try {
        const res = await fetch(`/api/v1/workspaces/${workspaceId}/projects`);
        if (res.ok) {
          const json = await res.json();
          const items = Array.isArray(json) ? json : json.data || [];
          if (isMounted) {
            setProjects(
              items.map((p: any) => ({
                id: p.id || p._id?.toString() || String(p._id),
                name: p.name || 'Untitled project',
                key: p.key || '',
              }))
            );
          }
        }
      } catch {
        // Non-critical fetch failure
      }
    };
    fetchProjects();
    return () => {
      isMounted = false;
    };
  }, [workspaceId]);

  // Close project dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (projectDropdownRef.current && !projectDropdownRef.current.contains(e.target as Node)) {
        setIsProjectDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentProject = projects.find((p) => p.id === selectedProjectId);

  // Results
  const [summaryData, setSummaryData] = useState<AiProjectSummaryResponse | null>(null);
  const [blockersData, setBlockersData] = useState<AiBlockersResponse | null>(null);
  const [standupData, setStandupData] = useState<AiStandupResponse | null>(null);
  const [standupScope, setStandupScope] = useState<'user' | 'team' | 'sprint'>('user');
  const [breakdownData, setBreakdownData] = useState<AiTaskBreakdownResponse | null>(null);
  const [releaseData, setReleaseData] = useState<AiReleaseNotesResponse | null>(null);

  // Inputs
  const [breakdownTitle, setBreakdownTitle] = useState('');
  const [breakdownDesc, setBreakdownDesc] = useState('');
  const [writingInput, setWritingInput] = useState('');
  const [writingAction, setWritingAction] = useState<string>('improve');
  const [writingResult, setWritingResult] = useState<string | null>(null);

  // ai-assistant.md safety: propose-then-confirm for AI-drafted tasks.
  const [breakdownSelected, setBreakdownSelected] = useState<number[]>([]);
  const [breakdownReview, setBreakdownReview] = useState(false);
  const [breakdownDrafts, setBreakdownDrafts] = useState<{ title: string; description: string }[]>([]);
  const [breakdownCreating, setBreakdownCreating] = useState(false);
  const [breakdownCreated, setBreakdownCreated] = useState(0);

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 1. Fetch Project Summary
  const handleGenerateSummary = async () => {
    if (!selectedProjectId) {
      setError('Please select a project from the dropdown above to generate a summary.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/ai/project-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: selectedProjectId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to generate summary');
      setSummaryData(json.data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Fetch Blockers
  const handleIdentifyBlockers = async () => {
    if (!selectedProjectId) {
      setError('Please select a project from the dropdown above to analyze blockers.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/ai/blockers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: selectedProjectId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to analyze blockers');
      setBlockersData(json.data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Fetch Standup & Sprint Digest
  const handleGenerateStandup = async (overrideScope?: 'user' | 'team' | 'sprint') => {
    const targetScope = overrideScope || standupScope;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/ai/standup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          projectId: selectedProjectId || undefined,
          scope: targetScope,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to generate standup');
      setStandupData(json.data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };


  // 4. Task Breakdown
  const handleBreakdownTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!breakdownTitle.trim()) return;

    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/ai/task-breakdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: breakdownTitle.trim(),
          description: breakdownDesc.trim() || undefined,
          projectId: selectedProjectId,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to breakdown task');
      setBreakdownData(json.data);
      setBreakdownSelected((json.data?.subtasks || []).map((_: any, i: number) => i));
      setBreakdownReview(false);
      setBreakdownCreated(0);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleBreakdownSelected = (i: number) => {
    setBreakdownSelected((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));
  };

  const startBreakdownReview = () => {
    if (!breakdownData || breakdownSelected.length === 0) return;
    setBreakdownDrafts(
      breakdownSelected
        .sort((a, b) => a - b)
        .map((i) => ({
          title: breakdownData.subtasks[i]?.title || 'Untitled task',
          description: breakdownData.subtasks[i]?.description || '',
        }))
    );
    setBreakdownReview(true);
  };

  // Confirm step: writes go through the same task service API, so RBAC and
  // audit apply automatically (ai-assistant.md architecture).
  const confirmBreakdownCreate = async () => {
    if (!selectedProjectId) {
      setError('Please select a project from the dropdown above to create tasks.');
      return;
    }
    setBreakdownCreating(true);
    setError(null);
    try {
      let created = 0;
      for (const d of breakdownDrafts) {
        if (!d.title.trim()) continue;
        const res = await fetch(`/api/v1/projects/${selectedProjectId}/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: d.title.trim(), description: d.description.trim() || undefined }),
        });
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          throw new Error(json.error?.message || json.error || 'Failed to create task');
        }
        created += 1;
      }
      setBreakdownCreated(created);
      setBreakdownReview(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBreakdownCreating(false);
    }
  };

  // 5. Writing Assistant
  const handleWritingAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!writingInput.trim()) return;

    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/ai/writing-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: writingInput.trim(),
          action: writingAction,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to rewrite text');
      setWritingResult(json.data.result);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // 6. Release Notes
  const handleGenerateReleaseNotes = async () => {
    if (!selectedProjectId) {
      setError('Please select a project from the dropdown above to generate release notes.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/ai/release-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: selectedProjectId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to generate release notes');
      setReleaseData(json.data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const tabs: { key: TabKey; label: string; icon: any }[] = [
    { key: 'chat',     label: 'Chat',         icon: MessageSquare },
    { key: 'search',   label: 'Search',       icon: Search },
    { key: 'summary',  label: 'Summary',      icon: TrendingUp },
    { key: 'blockers', label: 'Blockers',     icon: AlertCircle },
    { key: 'standup',  label: 'Standup',      icon: Calendar },
    { key: 'breakdown',label: 'Breakdown',    icon: ListTodo },
    { key: 'writing',  label: 'Writing',      icon: FileText },
    { key: 'release',  label: 'Release Notes',icon: Sparkles },
  ];


  return (
    <div className="flex flex-col h-full min-h-0 bg-white dark:bg-surface-sunken font-sans">

      {/* ── Fixed header + tabs (chat scrolls underneath) ── */}
      <div className="sticky top-0 z-20 bg-white dark:bg-surface-sunken shrink-0">
      {/* ── Header ── */}
      <div className="px-5 py-3.5 border-b border-slate-100 dark:border-line-soft flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-16 h-16 shrink-0 flex items-center justify-center">
            <SharkAvatar thinking={isLoading} size={64} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-ink-primary leading-tight">
              Mako
            </h2>
            <p className="text-[13px] text-slate-500 dark:text-zinc-400">Your AI teammate & agile copilot</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* ── 1. Connected to Project / Project Switcher Dropdown ── */}
          <div className="relative" ref={projectDropdownRef}>
            <button
              type="button"
              onClick={() => setIsProjectDropdownOpen((v) => !v)}
              className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-ink-primary bg-slate-50 dark:bg-surface border border-slate-200 dark:border-line-soft hover:border-slate-300 dark:hover:border-slate-600 rounded-lg px-2.5 py-1.5 transition shadow-sm"
              title="Click to switch active project context for Mako"
            >
              <Folder className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
              <span className="max-w-[130px] sm:max-w-[170px] truncate">
                {currentProject
                  ? `Connected to ${currentProject.name}`
                  : selectedProjectId
                  ? 'Connected to project'
                  : 'Workspace (All projects)'}
              </span>
              <ChevronDown
                className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${
                  isProjectDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isProjectDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-64 bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-xl shadow-xl z-50 py-1.5 text-xs animate-in fade-in zoom-in-95">
                <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Select Project Scope
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProjectId(undefined);
                    setIsProjectDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-surface-hover transition ${
                    !selectedProjectId
                      ? 'text-purple-600 dark:text-purple-400 font-semibold bg-purple-50/50 dark:bg-purple-950/20'
                      : 'text-slate-700 dark:text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <LayoutGrid className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">Workspace (All projects)</span>
                  </div>
                  {!selectedProjectId && <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />}
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-line-soft/80" />
                <div className="max-h-56 overflow-y-auto">
                  {projects.length === 0 ? (
                    <div className="px-3 py-2 text-[11px] text-slate-400">
                      {selectedProjectId ? 'Current project active' : 'No projects found'}
                    </div>
                  ) : (
                    projects.map((p) => {
                      const isSelected = selectedProjectId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedProjectId(p.id);
                            setIsProjectDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-surface-hover transition ${
                            isSelected
                              ? 'text-purple-600 dark:text-purple-400 font-semibold bg-purple-50/50 dark:bg-purple-950/20'
                              : 'text-slate-700 dark:text-zinc-300'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Folder className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                            <div className="truncate">
                              <span className="truncate block font-medium">{p.name}</span>
                              {p.key && (
                                <span className="text-[10px] text-slate-400 font-mono">[{p.key}]</span>
                              )}
                            </div>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* ── 2. Project-aware Context Toggle ── */}
          <button
            type="button"
            role="switch"
            aria-checked={isProjectAware}
            aria-label="Toggle project-aware context"
            onClick={() => setIsProjectAware((v) => !v)}
            className="inline-flex items-center gap-2 rounded-full transition"
            title={
              isProjectAware
                ? 'Project-aware context enabled: AI uses live tasks, meetings, and calendar data from your workspace. Click to pause.'
                : 'Project context paused: AI answers cleanly as a general engineering copilot without reading workspace data. Click to enable.'
            }
          >
            <span
              className={`text-[11px] font-semibold transition ${
                isProjectAware ? 'text-purple-600 dark:text-purple-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Project-aware
            </span>
            <span
              className={`relative w-8 h-[18px] rounded-full transition-colors shrink-0 ${
                isProjectAware ? 'bg-purple-600' : 'bg-slate-300 dark:bg-zinc-600'
              }`}
            >
              <span
                className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-all ${
                  isProjectAware ? 'left-[16px]' : 'left-[2px]'
                }`}
              />
            </span>
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ── Underline tab navigation ── */}
      <div className="flex items-center border-b border-slate-100 dark:border-line-soft/80 px-2 shrink-0 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => {
                setActiveTab(tab.key);
                setError(null);
                // Switching away from chat closes recent chats panel
                if (tab.key !== 'chat') setShowRecentChats(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-3 text-xs font-medium whitespace-nowrap border-b-2 -mb-px transition ${
                isActive
                  ? 'border-purple-600 text-purple-700 dark:text-purple-400 dark:border-purple-400'
                  : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}

        {/* Recent chats toggle (right-aligned) */}
        <div className="ml-auto pl-2 shrink-0">
          <button
            onClick={() => {
              setShowRecentChats((v) => !v);
              setActiveTab('chat');
              setError(null);
            }}
            className={`flex items-center gap-1.5 text-xs font-medium py-3 px-3 border-b-2 -mb-px whitespace-nowrap transition ${
              showRecentChats
                ? 'border-purple-600 text-purple-700 dark:text-purple-400 dark:border-purple-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-zinc-300 dark:hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Recent chats
            <ChevronDown
              className={`w-3 h-3 transition-transform duration-200 ${showRecentChats ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>
      </div>


      {/* Error alert */}
      {error && (
        <div className="m-4 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tab Content */}
      {activeTab === 'chat' ? (
        /* ── Chat tab uses full remaining height ── */
        <div className="flex-1 min-h-0 overflow-hidden">
          <AiChatPanel
            workspaceId={workspaceId}
            projectId={selectedProjectId}
            projectAware={isProjectAware}
            externalShowHistory={showRecentChats}
            onMeetingScheduled={onMeetingScheduled}
          />
        </div>
      ) : activeTab === 'search' ? (
        /* ── Universal AI Search tab ── */
        <div className="flex-1 min-h-0 p-5 overflow-hidden">
          <AiSearchPanel workspaceId={workspaceId} projectId={selectedProjectId} />
        </div>
      ) : (
      <div className="flex-1 overflow-y-auto p-5 space-y-4">

        {/* ── 1. Summary Tab ── */}
        {activeTab === 'summary' && (

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-ink-primary">Project Velocity & Progress</h4>
                <p className="text-[11px] text-slate-500">Real-time AI summary synthesized from project tasks.</p>
              </div>
              <button
                onClick={handleGenerateSummary}
                disabled={isLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm transition"
              >
                {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Generate</span>
              </button>
            </div>

            {summaryData && (
              <div className="space-y-3">
                <div className="p-4 bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/50 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-purple-900 dark:text-purple-300">Progress</span>
                    <span className="text-xs font-bold text-purple-700 dark:text-purple-400">
                      {summaryData.progressPercent}%
                    </span>
                  </div>
                  <div className="w-full bg-purple-200/60 dark:bg-purple-900/60 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-purple-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${summaryData.progressPercent}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-600 leading-relaxed pt-1">
                    {summaryData.summary}
                  </p>
                </div>

                {summaryData.nextMilestone && (
                  <div className="p-3 bg-slate-50 dark:bg-surface/50 border border-slate-200 dark:border-line-soft rounded-xl flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Next Milestone</span>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-600">
                        {summaryData.nextMilestone.title}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-purple-600 dark:text-purple-400">
                      {summaryData.nextMilestone.remainingTasks} remaining
                    </span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Highlights</span>
                  {summaryData.highlights.map((h, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-500">
                      <ChevronRight className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </div>
                  ))}
                </div>

                {/* ai-assistant.md: cite sources — every answer links to the tasks/projects it used */}
                {summaryData.citations && summaryData.citations.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                      Sources · {summaryData.citations.length}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {summaryData.citations.map((c, i) => (
                        <span
                          key={c.id || i}
                          title={c.title}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-surface border border-slate-200 dark:border-line-soft text-[10px] font-semibold text-slate-600 dark:text-slate-400"
                        >
                          <FileText className="w-3 h-3 text-purple-500" />
                          {c.key || c.title.slice(0, 24)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── 2. Blockers Tab ── */}
        {activeTab === 'blockers' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-ink-primary">Delivery Risks & Blockers</h4>
                <p className="text-[11px] text-slate-500">Detects overdue items, blocked dependencies, and stale tasks.</p>
              </div>
              <button
                onClick={handleIdentifyBlockers}
                disabled={isLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm transition"
              >
                {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <AlertCircle className="w-3.5 h-3.5" />}
                <span>Analyze</span>
              </button>
            </div>

            {blockersData && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-500">Overall Risk Level:</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      blockersData.riskLevel === 'high'
                        ? 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200'
                        : blockersData.riskLevel === 'medium'
                        ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200'
                        : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200'
                    }`}
                  >
                    {blockersData.riskLevel}
                  </span>
                </div>

                {blockersData.blockers.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 dark:bg-surface/40 rounded-xl">
                    No active blockers detected. The sprint is healthy!
                  </div>
                ) : (
                  blockersData.blockers.map((b) => (
                    <div
                      key={b.taskId}
                      className="p-3 bg-red-50/50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-xl space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-ink-primary">
                          {b.taskKey ? `${b.taskKey} — ` : ''}
                          {b.title}
                        </span>
                        <span className="text-[10px] font-semibold text-red-600 dark:text-red-400 capitalize">
                          {b.priority}
                        </span>
                      </div>
                      <p className="text-[11px] text-red-800 dark:text-red-300">{b.reason}</p>
                      <div className="text-[11px] text-slate-600 dark:text-slate-500 flex items-center gap-1.5 pt-0.5">
                        <ArrowRight className="w-3 h-3 text-red-500" />
                        <span className="italic">{b.suggestedAction}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* ── 3. Standup & Digest Tab ── */}
        {activeTab === 'standup' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-ink-primary">Daily Standup & Sprint Digest</h4>
                <p className="text-[11px] text-slate-500">Auto-synthesized from completed tasks, PRs, and sprint health.</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleGenerateStandup()}
                  disabled={isLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm transition"
                >
                  {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calendar className="w-3.5 h-3.5" />}
                  <span>Generate</span>
                </button>
              </div>
            </div>

            {/* Scope switcher pills */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-surface border border-slate-200 dark:border-line-soft rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setStandupScope('user');
                  if (standupData && standupData.scope !== 'user') handleGenerateStandup('user');
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2.5 rounded-md text-xs font-medium transition ${
                  standupScope === 'user'
                    ? 'bg-white dark:bg-surface-hover text-slate-900 dark:text-ink-primary shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <span>👤 My Standup</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStandupScope('team');
                  if (standupData && standupData.scope !== 'team') handleGenerateStandup('team');
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2.5 rounded-md text-xs font-medium transition ${
                  standupScope === 'team'
                    ? 'bg-white dark:bg-surface-hover text-slate-900 dark:text-ink-primary shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <span>👥 Team Standup</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStandupScope('sprint');
                  if (standupData && standupData.scope !== 'sprint') handleGenerateStandup('sprint');
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2.5 rounded-md text-xs font-medium transition ${
                  standupScope === 'sprint'
                    ? 'bg-white dark:bg-surface-hover text-slate-900 dark:text-ink-primary shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <span>⚡ Sprint Digest</span>
              </button>
            </div>

            {standupData && (
              <div className="space-y-4">
                {/* Sprint Digest Special View */}
                {standupData.scope === 'sprint' && standupData.sprintDigest && (
                  <div className="p-3.5 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-ink-primary">
                            {standupData.sprintDigest.sprintName || 'Current Sprint'}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              standupData.sprintDigest.burndownStatus === 'on_track'
                                ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                                : standupData.sprintDigest.burndownStatus === 'at_risk'
                                ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                                : 'bg-red-500/10 text-red-600 border border-red-500/20'
                            }`}
                          >
                            {standupData.sprintDigest.burndownStatus === 'on_track'
                              ? '🟢 On Track'
                              : standupData.sprintDigest.burndownStatus === 'at_risk'
                              ? '🟡 At Risk'
                              : '🔴 Behind Schedule'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {standupData.sprintDigest.daysRemaining} days remaining in cycle
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-bold text-slate-900 dark:text-ink-primary">
                          {standupData.sprintDigest.progressPercent}%
                        </span>
                        <p className="text-[10px] text-slate-500">
                          {standupData.sprintDigest.completedPoints} / {standupData.sprintDigest.totalPoints} pts
                        </p>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-2 bg-slate-200 dark:bg-surface-hover rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, standupData.sprintDigest.progressPercent)}%` }}
                      />
                    </div>

                    {/* 3 Metric Pills */}
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="p-2 bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-lg">
                        <div className="text-xs font-bold text-slate-900 dark:text-ink-primary">
                          {standupData.sprintDigest.completedTasks}/{standupData.sprintDigest.totalTasks}
                        </div>
                        <div className="text-[10px] text-slate-500">Tasks Done</div>
                      </div>
                      <div className="p-2 bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-lg">
                        <div className="text-xs font-bold text-amber-600">
                          {standupData.sprintDigest.rolloverRisks.length}
                        </div>
                        <div className="text-[10px] text-slate-500">Rollover Risks</div>
                      </div>
                      <div className="p-2 bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-lg">
                        <div className="text-xs font-bold text-slate-900 dark:text-ink-primary">
                          {standupData.sprintDigest.recentCommitsCount || 0}
                        </div>
                        <div className="text-[10px] text-slate-500">Commits / PRs</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Team Members Card List in Team View */}
                {standupData.scope === 'team' && standupData.teamMembers && standupData.teamMembers.length > 0 && (
                  <div className="space-y-2">
                    <h5 className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Team Member Breakdown ({standupData.teamMembers.length})
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {standupData.teamMembers.map((member) => (
                        <div
                          key={member.userId}
                          className="p-2.5 bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-xl space-y-1.5 shadow-sm"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-900 dark:text-ink-primary truncate">
                              👤 {member.userName}
                            </span>
                            {member.blockers.length > 0 && (
                              <span className="text-[10px] font-medium text-red-600 bg-red-500/10 px-1.5 py-0.5 rounded">
                                {member.blockers.length} blocked
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center justify-between">
                            <span>✅ {member.yesterday.length} done</span>
                            <span>⏳ {member.today.length} in flight</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Formatted Markdown Box ready to copy */}
                <div className="relative p-4 bg-slate-50 dark:bg-surface/60 border border-slate-200 dark:border-line-soft rounded-xl font-mono text-xs text-slate-800 dark:text-slate-600 whitespace-pre-wrap leading-relaxed">
                  <button
                    onClick={() => copyToClipboard(standupData.summaryText)}
                    className="absolute top-3 right-3 p-1.5 bg-white dark:bg-surface-hover border border-slate-200 dark:border-line rounded-lg text-slate-600 dark:text-slate-500 hover:bg-slate-50 shadow-sm transition"
                    title="Copy for Slack / Teams"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  {standupData.summaryText}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── 4. Task Breakdown Tab ── */}
        {activeTab === 'breakdown' && (
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-ink-primary">Smart Task Breakdown</h4>
              <p className="text-[11px] text-slate-500">
                Transforms high-level features into subtasks, story points, and acceptance criteria.
              </p>
            </div>

            <form onSubmit={handleBreakdownTask} className="space-y-3">
              <input
                type="text"
                required
                value={breakdownTitle}
                onChange={(e) => setBreakdownTitle(e.target.value)}
                placeholder="Task title (e.g. Implement Webhook Dispatcher)"
                className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-line-soft bg-white dark:bg-surface rounded-xl text-slate-900 dark:text-ink-primary placeholder-slate-400 focus:outline-none focus:border-purple-500"
              />
              <textarea
                rows={2}
                value={breakdownDesc}
                onChange={(e) => setBreakdownDesc(e.target.value)}
                placeholder="Optional description / requirements..."
                className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-line-soft bg-white dark:bg-surface rounded-xl text-slate-900 dark:text-ink-primary placeholder-slate-400 focus:outline-none focus:border-purple-500 resize-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isLoading || !breakdownTitle.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-sm transition"
                >
                  {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>Break Down</span>
                </button>
              </div>
            </form>

            {breakdownData && (
              <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-line-soft/80">
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-500">Story Points:</span>
                  <span className="px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold">
                    {breakdownData.estimatedStoryPoints} pts
                  </span>
                  <span className="font-semibold text-slate-600 dark:text-slate-500">Complexity:</span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold capitalize">
                    {breakdownData.complexity}
                  </span>
                </div>

                {/* Subtasks — select what to create (propose, then confirm) */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                    Suggested Subtasks · {breakdownSelected.length} selected
                  </span>
                  {breakdownData.subtasks.map((st, i) => {
                    const checked = breakdownSelected.includes(i);
                    return (
                      <label
                        key={i}
                        className={`p-3 border rounded-xl space-y-1 cursor-pointer transition flex gap-2.5 ${
                          checked
                            ? 'bg-purple-50/60 dark:bg-purple-950/20 border-purple-200 dark:border-purple-900/50'
                            : 'bg-slate-50 dark:bg-surface/50 border-slate-200 dark:border-line-soft opacity-70'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleBreakdownSelected(i)}
                          className="mt-1 rounded accent-purple-600"
                          aria-label={`Select ${st.title}`}
                        />
                        <span className="flex-1 min-w-0">
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-600">{st.title}</span>
                            {st.estimatedHours && (
                              <span className="text-[10px] text-slate-400 flex items-center gap-1 shrink-0">
                                <Clock className="w-3 h-3" />
                                {st.estimatedHours}h
                              </span>
                            )}
                          </span>
                          {st.description && <span className="block text-[11px] text-slate-500 mt-0.5">{st.description}</span>}
                        </span>
                      </label>
                    );
                  })}
                </div>

                {breakdownCreated > 0 && (
                  <p className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
                    Created {breakdownCreated} task{breakdownCreated === 1 ? '' : 's'} in the current project.
                  </p>
                )}

                {!breakdownReview ? (
                  <button
                    type="button"
                    onClick={startBreakdownReview}
                    disabled={breakdownSelected.length === 0 || !selectedProjectId}
                    title={!selectedProjectId ? 'Select a project first' : undefined}
                    className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition"
                  >
                    Review & create {breakdownSelected.length} task{breakdownSelected.length === 1 ? '' : 's'}
                  </button>

                ) : (
                  <div className="p-4 bg-white dark:bg-surface border-2 border-purple-200 dark:border-purple-900/60 rounded-xl space-y-3" role="dialog" aria-label="Confirm AI-drafted tasks">
                    <p className="text-xs font-bold text-slate-900 dark:text-ink-primary">
                      Confirm before creating — edit titles inline, then confirm.
                    </p>
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {breakdownDrafts.map((d, i) => (
                        <div key={i} className="space-y-1">
                          <input
                            value={d.title}
                            onChange={(e) =>
                              setBreakdownDrafts((prev) => prev.map((x, xi) => (xi === i ? { ...x, title: e.target.value } : x)))
                            }
                            aria-label={`Task ${i + 1} title`}
                            className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-purple-500"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setBreakdownReview(false)}
                        className="flex-1 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={confirmBreakdownCreate}
                        disabled={breakdownCreating}
                        className="flex-1 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1"
                      >
                        {breakdownCreating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Confirm & create'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Acceptance Criteria */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Acceptance Criteria</span>
                  {breakdownData.acceptanceCriteria.map((ac, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-500">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{ac}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── 5. Writing Assistant Tab ── */}
        {activeTab === 'writing' && (
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-ink-primary">Engineering Writing Assistant</h4>
              <p className="text-[11px] text-slate-500">Refine task descriptions, comments, or documentation.</p>
            </div>

            <form onSubmit={handleWritingAssistant} className="space-y-3">
              <div className="flex gap-2">
                <select
                  value={writingAction}
                  onChange={(e) => setWritingAction(e.target.value)}
                  className="text-xs px-2.5 py-1.5 border border-slate-200 dark:border-line-soft bg-white dark:bg-surface rounded-lg text-slate-800 dark:text-slate-600 focus:outline-none"
                >
                  <option value="improve">Improve clarity & tone</option>
                  <option value="summarize">Summarize in bullets</option>
                  <option value="shorten">Make concise</option>
                  <option value="make_actionable">Make actionable</option>
                  <option value="generate_acceptance_criteria">Generate acceptance criteria</option>
                </select>
              </div>

              <textarea
                rows={4}
                required
                value={writingInput}
                onChange={(e) => setWritingInput(e.target.value)}
                placeholder="Paste your text here to rewrite..."
                className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-line-soft bg-white dark:bg-surface rounded-xl text-slate-900 dark:text-ink-primary placeholder-slate-400 focus:outline-none focus:border-purple-500 resize-none"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isLoading || !writingInput.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-sm transition"
                >
                  {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>Refine Text</span>
                </button>
              </div>
            </form>

            {writingResult && (
              <div className="relative p-4 bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900/60 rounded-xl space-y-2">
                <button
                  onClick={() => copyToClipboard(writingResult)}
                  className="absolute top-3 right-3 p-1.5 bg-white dark:bg-surface-hover border border-purple-200 dark:border-purple-800 rounded-lg text-slate-600 dark:text-slate-500 hover:bg-slate-50 shadow-sm"
                  title="Copy result"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wide">
                  Refined Output
                </span>
                <p className="text-xs text-slate-800 dark:text-slate-600 whitespace-pre-wrap leading-relaxed pr-8">
                  {writingResult}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ── 6. Release Notes Tab ── */}
        {activeTab === 'release' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-ink-primary">Automated Release Notes</h4>
                <p className="text-[11px] text-slate-500">Compiles completed project tasks into Markdown release notes.</p>
              </div>
              <button
                onClick={handleGenerateReleaseNotes}
                disabled={isLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm transition"
              >
                {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Generate</span>
              </button>
            </div>

            {releaseData && (
              <div className="relative p-4 bg-slate-50 dark:bg-surface/60 border border-slate-200 dark:border-line-soft rounded-xl space-y-2">
                <button
                  onClick={() => copyToClipboard(releaseData.markdown)}
                  className="absolute top-3 right-3 p-1.5 bg-white dark:bg-surface-hover border border-slate-200 dark:border-line rounded-lg text-slate-600 dark:text-slate-500 hover:bg-slate-50 shadow-sm"
                  title="Copy Markdown"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <div className="font-mono text-xs text-slate-800 dark:text-slate-600 whitespace-pre-wrap leading-relaxed pr-8">
                  {releaseData.markdown}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      )}
    </div>
  );
}


