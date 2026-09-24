'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Home,
  FolderKanban,
  CheckSquare,
  GitBranch,
  Calendar,
  GitFork,
  AlertCircle,
  CloudUpload,
  Users,
  MessageSquare,
  Video,
  HardDrive,
  Sparkles,
  HelpCircle,
  Settings,
  Search,
  Bell,
  ChevronDown,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  MoreVertical,
  Check,
  CheckCircle2,
  Clock,
  UserPlus,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  XCircle,
  X,
  FileText,
  Smartphone,
  PenTool,
  Server,
  FileCode,
} from 'lucide-react';
import { Logo } from '@/components/Logo';

// -------------------------------------------------------------
// Sample Initial Data matching UI Design Mockup
// -------------------------------------------------------------
const INITIAL_PROJECTS = [
  {
    id: 'klyro-website',
    name: 'Klyro Website',
    desc: 'Main marketing website and landing pages',
    iconBg: 'bg-purple-600',
    iconText: 'K',
    progress: 68,
    status: 'In Progress',
    statusColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    members: ['FA', 'SW', 'AJ'],
    extraMembers: 3,
  },
  {
    id: 'mobile-app',
    name: 'Mobile App',
    desc: 'iOS & Android application',
    iconBg: 'bg-blue-600',
    iconText: '📱',
    progress: 42,
    status: 'Planning',
    statusColor: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    members: ['FA', 'MA'],
    extraMembers: 2,
  },
  {
    id: 'design-system',
    name: 'Design System',
    desc: 'UI components and design tokens',
    iconBg: 'bg-pink-600',
    iconText: '✏️',
    progress: 76,
    status: 'In Progress',
    statusColor: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    members: ['SW', 'AJ'],
    extraMembers: 1,
  },
  {
    id: 'backend-api',
    name: 'Backend API',
    desc: 'Core API services and database',
    iconBg: 'bg-emerald-600',
    iconText: '💻',
    progress: 55,
    status: 'In Progress',
    statusColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    members: ['FA', 'AB'],
    extraMembers: 0,
  },
  {
    id: 'ai-assistant',
    name: 'AI Assistant',
    desc: 'AI features and integrations',
    iconBg: 'bg-indigo-600',
    iconText: '✨',
    progress: 28,
    status: 'Planning',
    statusColor: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    members: ['FA', 'SW'],
    extraMembers: 2,
  },
  {
    id: 'marketing-site',
    name: 'Marketing Site',
    desc: 'Product marketing and docs',
    iconBg: 'bg-amber-600',
    iconText: '📄',
    progress: 90,
    status: 'Review',
    statusColor: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    members: ['AJ', 'SW'],
    extraMembers: 1,
  },
];

const INITIAL_TASKS = [
  {
    id: 'task-1',
    title: 'Fix payment webhook handling',
    priority: 'High',
    priorityColor: 'bg-red-500/15 text-red-400 border-red-500/30',
    due: 'Today',
    assignee: 'FA',
    completed: false,
  },
  {
    id: 'task-2',
    title: 'Update landing page copy',
    priority: 'Medium',
    priorityColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    due: 'Today',
    assignee: 'SW',
    completed: false,
  },
  {
    id: 'task-3',
    title: 'Implement user analytics',
    priority: 'Medium',
    priorityColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    due: 'Today',
    assignee: 'AJ',
    completed: false,
  },
  {
    id: 'task-4',
    title: 'Design mobile onboarding',
    priority: 'Low',
    priorityColor: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    due: 'Tomorrow',
    assignee: 'SW',
    completed: false,
  },
  {
    id: 'task-5',
    title: 'Write API documentation',
    priority: 'Medium',
    priorityColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    due: 'Tomorrow',
    assignee: 'FA',
    completed: false,
  },
];

const UPCOMING_MEETINGS = [
  {
    id: 'meet-1',
    title: 'Weekly Engineering Sync',
    time: 'Today • 10:00 AM – 11:00 AM',
    color: 'bg-blue-500/20 text-blue-400',
    avatars: ['FA', 'AJ', 'SW'],
  },
  {
    id: 'meet-2',
    title: 'Design Review',
    time: 'Today • 2:00 PM – 3:00 PM',
    color: 'bg-pink-500/20 text-pink-400',
    avatars: ['SW', 'FA'],
  },
  {
    id: 'meet-3',
    title: 'Product Planning',
    time: 'Tomorrow • 11:00 AM – 12:00 PM',
    color: 'bg-emerald-500/20 text-emerald-400',
    avatars: ['MA', 'FA', 'AJ'],
  },
];

const RECENT_ACTIVITIES = [
  {
    id: 'act-1',
    actor: 'Sarah',
    action: 'completed',
    target: 'Design system components',
    time: '2h ago',
    icon: CheckCircle2,
    iconColor: 'bg-blue-600/20 text-blue-400',
  },
  {
    id: 'act-2',
    actor: 'Abdul',
    action: 'assigned you',
    target: 'Backend API integration',
    time: '3h ago',
    icon: ArrowRight,
    iconColor: 'bg-purple-600/20 text-purple-400',
  },
  {
    id: 'act-3',
    actor: 'Mohammed',
    action: 'created a new project',
    target: 'Mobile App',
    time: '5h ago',
    icon: Plus,
    iconColor: 'bg-emerald-600/20 text-emerald-400',
  },
  {
    id: 'act-4',
    actor: 'Team',
    action: 'had a meeting',
    target: 'Product Planning',
    time: 'Yesterday',
    icon: Video,
    iconColor: 'bg-indigo-600/20 text-indigo-400',
  },
  {
    id: 'act-5',
    actor: 'You',
    action: 'uploaded a file',
    target: 'Project requirements.pdf',
    time: 'Yesterday',
    icon: FileText,
    iconColor: 'bg-violet-600/20 text-violet-400',
  },
];

export default function WorkspaceDashboard() {
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [activeNav, setActiveNav] = useState('Home');
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Toggle task completion status
  const toggleTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t))
    );
  };

  return (
    <div className="flex h-screen bg-[#0B0E14] text-slate-100 font-sans antialiased overflow-hidden">
      {/* ---------------- LEFT SIDEBAR ---------------- */}
      <aside className="w-64 flex-shrink-0 bg-[#080A0F] border-r border-[#1B202F] flex flex-col justify-between select-none">
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Brand Logo Header */}
          <div className="px-5 py-5 border-b border-[#181D2B]">
            <Link href="/" className="flex items-center gap-3">
              <Logo size="sm" theme="dark" showTagline={false} />
            </Link>
          </div>

          {/* Navigation Items */}
          <nav className="p-3 space-y-6 text-xs">
            {/* Top Home Link */}
            <div>
              <button
                type="button"
                onClick={() => setActiveNav('Home')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium transition ${
                  activeNav === 'Home'
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-white hover:bg-[#141724]'
                }`}
              >
                <Home className="w-4 h-4" />
                <span>Home</span>
              </button>
            </div>

            {/* Group: WORK */}
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Work
              </div>
              {[
                { name: 'Projects', icon: FolderKanban },
                { name: 'Tasks', icon: CheckSquare },
                { name: 'Roadmaps', icon: GitBranch },
                { name: 'Calendar', icon: Calendar },
              ].map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setActiveNav(item.name)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-lg font-medium transition ${
                    activeNav === item.name
                      ? 'bg-[#181C2B] text-white font-semibold'
                      : 'text-slate-400 hover:text-white hover:bg-[#121520]'
                  }`}
                >
                  <item.icon className="w-4 h-4 text-slate-400" />
                  <span>{item.name}</span>
                </button>
              ))}
            </div>

            {/* Group: DEVELOPMENT */}
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Development
              </div>
              {[
                { name: 'Repositories', icon: GitFork },
                { name: 'Issues', icon: AlertCircle },
                { name: 'Deployments', icon: CloudUpload },
              ].map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setActiveNav(item.name)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-lg font-medium transition ${
                    activeNav === item.name
                      ? 'bg-[#181C2B] text-white'
                      : 'text-slate-400 hover:text-white hover:bg-[#121520]'
                  }`}
                >
                  <item.icon className="w-4 h-4 text-slate-400" />
                  <span>{item.name}</span>
                </button>
              ))}
            </div>

            {/* Group: COLLABORATE */}
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Collaborate
              </div>
              {[
                { name: 'Teams', icon: Users },
                { name: 'Chat', icon: MessageSquare },
                { name: 'Meetings', icon: Video },
                { name: 'Drive', icon: HardDrive },
              ].map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setActiveNav(item.name)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-lg font-medium transition ${
                    activeNav === item.name
                      ? 'bg-[#181C2B] text-white'
                      : 'text-slate-400 hover:text-white hover:bg-[#121520]'
                  }`}
                >
                  <item.icon className="w-4 h-4 text-slate-400" />
                  <span>{item.name}</span>
                </button>
              ))}
            </div>

            {/* Group: AI */}
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                AI
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('AI Assistant')}
                className={`w-full flex items-center justify-between px-3.5 py-2 rounded-lg font-medium transition ${
                  activeNav === 'AI Assistant'
                    ? 'bg-[#181C2B] text-white'
                    : 'text-slate-400 hover:text-white hover:bg-[#121520]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <span>AI Assistant</span>
                </div>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-semibold border border-indigo-500/30">
                  Beta
                </span>
              </button>
            </div>

            {/* Group: RECENT */}
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Recent
              </div>
              {[
                { name: 'Klyro Website', color: 'bg-purple-500' },
                { name: 'Mobile App', color: 'bg-blue-500' },
                { name: 'Design System', color: 'bg-pink-500' },
                { name: 'Backend API', color: 'bg-emerald-500' },
              ].map((item) => (
                <button
                  key={item.name}
                  type="button"
                  className="w-full flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#121520] transition truncate"
                >
                  <span className={`w-2 h-2 rounded-full ${item.color}`} />
                  <span className="truncate">{item.name}</span>
                </button>
              ))}
            </div>
          </nav>
        </div>

        {/* Bottom Pinned Help & Workspace Settings */}
        <div className="p-3 border-t border-[#181D2B] space-y-1 text-xs">
          <button
            type="button"
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#121520] transition"
          >
            <HelpCircle className="w-4 h-4 text-slate-400" />
            <span>Help &amp; Support</span>
          </button>
          <button
            type="button"
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#121520] transition"
          >
            <Settings className="w-4 h-4 text-slate-400" />
            <span>Workspace Settings</span>
          </button>
        </div>
      </aside>

      {/* ---------------- MAIN CONTENT AREA ---------------- */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#0B0E14]">
        {/* Top Navbar */}
        <header className="h-16 border-b border-[#181D2B] px-8 flex items-center justify-between flex-shrink-0 bg-[#0B0E14]">
          {/* Quick Search */}
          <div className="relative w-96">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search anything... ⌘K"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#121520] border border-[#202638] rounded-xl pl-10 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
            />
          </div>

          {/* User & Notification Controls */}
          <div className="flex items-center gap-4">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 rounded-xl bg-[#121520] border border-[#202638] text-slate-400 hover:text-white transition"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                  4
                </span>
              </button>

              {/* Notification Popover */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-[#121520] border border-[#202638] rounded-2xl shadow-2xl p-4 z-50">
                  <div className="flex items-center justify-between pb-3 border-b border-[#202638]">
                    <span className="text-xs font-bold text-slate-200">Notifications</span>
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      className="text-slate-500 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-3 pt-3 text-xs">
                    <div className="p-2 rounded-lg bg-[#181D2B] text-slate-300">
                      <span className="text-indigo-400 font-semibold">Sarah Williams</span> merged PR #42 into staging.
                    </div>
                    <div className="p-2 rounded-lg bg-[#181D2B] text-slate-300">
                      Meeting <span className="text-emerald-400 font-semibold">Engineering Sync</span> starts in 2 hours.
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="flex items-center gap-3 pl-2 border-l border-[#1F2536]">
              <div className="relative">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-xs text-white shadow-sm">
                  FA
                </div>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[#0B0E14]" />
              </div>
              <div className="flex flex-col text-left">
                <span className="text-xs font-semibold text-slate-200 leading-tight">Fareed Ahmed</span>
                <span className="text-[10px] text-slate-400 leading-tight">Admin</span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </div>
          </div>
        </header>

        {/* Dashboard Scrollable Body */}
        <main className="flex-1 overflow-y-auto px-8 py-7 space-y-6">
          {/* 1. Header Banner & Welcome */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left: Greeting */}
            <div className="lg:col-span-7 flex flex-col justify-center space-y-1">
              <span className="text-xs font-semibold text-indigo-400 tracking-wide">Good morning,</span>
              <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
                Fareed <span className="inline-block animate-bounce">👋</span>
              </h1>
              <p className="text-xs text-slate-400">
                Here&apos;s what&apos;s happening across your workspace today.
              </p>
            </div>

            {/* Right: Cosmic CTA Card */}
            <div className="lg:col-span-5 relative rounded-2xl overflow-hidden p-6 border border-indigo-500/30 bg-gradient-to-br from-indigo-950/60 via-[#14122E] to-purple-950/40 shadow-xl flex items-center justify-between">
              <div className="absolute -top-12 -right-12 w-48 h-48 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
              <div className="space-y-1 z-10">
                <h3 className="text-base font-bold text-white tracking-tight">Build better, together.</h3>
                <p className="text-xs text-slate-300 max-w-[220px]">
                  Turn ideas into real products with your team.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('create-project')}
                className="z-10 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs text-white bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/40 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Create New Project</span>
              </button>
            </div>
          </div>

          {/* 2. Key Metrics 4-Card Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Metric 1 */}
            <div className="bg-[#121520] border border-[#1E2435] rounded-2xl p-4 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-slate-400">Active Projects</span>
                <div className="text-2xl font-bold text-white tracking-tight">6</div>
                <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>2 this week</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center">
                <FolderKanban className="w-5 h-5" />
              </div>
            </div>

            {/* Metric 2 */}
            <div className="bg-[#121520] border border-[#1E2435] rounded-2xl p-4 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-slate-400">Open Tasks</span>
                <div className="text-2xl font-bold text-white tracking-tight">23</div>
                <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                  <span>5 completed</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
                <CheckSquare className="w-5 h-5" />
              </div>
            </div>

            {/* Metric 3 */}
            <div className="bg-[#121520] border border-[#1E2435] rounded-2xl p-4 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-slate-400">Upcoming Meetings</span>
                <div className="text-2xl font-bold text-white tracking-tight">3</div>
                <div className="flex items-center gap-1 text-[11px] font-medium text-indigo-400">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Next: 2h 30m</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20 flex items-center justify-center">
                <Calendar className="w-5 h-5" />
              </div>
            </div>

            {/* Metric 4 */}
            <div className="bg-[#121520] border border-[#1E2435] rounded-2xl p-4 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-slate-400">Active Team Members</span>
                <div className="text-2xl font-bold text-white tracking-tight">8</div>
                <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>1 joined</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* 3. Main Dashboard Grid (3 Columns) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left & Center Section (8 Cols) */}
            <div className="lg:col-span-8 space-y-6">
              {/* Project Overview Card */}
              <div className="bg-[#121520] border border-[#1E2435] rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-white">Project Overview</h2>
                    <p className="text-[11px] text-slate-400">Your projects at a glance</p>
                  </div>
                  <button
                    type="button"
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition"
                  >
                    <span>View all</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Projects Table / Row list */}
                <div className="space-y-3">
                  {INITIAL_PROJECTS.map((project) => (
                    <div
                      key={project.id}
                      className="p-3.5 rounded-xl bg-[#161B29] border border-[#1F2639] hover:border-indigo-500/40 transition-all flex items-center justify-between gap-4"
                    >
                      {/* Project identity */}
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div
                          className={`w-9 h-9 rounded-xl ${project.iconBg} flex items-center justify-center font-bold text-sm text-white shadow-sm flex-shrink-0`}
                        >
                          {project.iconText}
                        </div>
                        <div className="truncate">
                          <h4 className="text-xs font-bold text-slate-200 truncate">
                            {project.name}
                          </h4>
                          <p className="text-[10px] text-slate-400 truncate">{project.desc}</p>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="hidden sm:flex items-center gap-3 flex-1 max-w-[180px]">
                        <div className="w-full bg-[#0B0E14] rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-emerald-400 h-1.5 rounded-full transition-all"
                            style={{ width: `${project.progress}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-mono font-medium text-slate-400 w-8">
                          {project.progress}%
                        </span>
                      </div>

                      {/* Status badge */}
                      <div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border ${project.statusColor}`}
                        >
                          {project.status}
                        </span>
                      </div>

                      {/* Team Avatars */}
                      <div className="flex items-center -space-x-1.5">
                        {project.members.map((m, idx) => (
                          <div
                            key={idx}
                            className="w-6 h-6 rounded-full bg-slate-700 border-2 border-[#161B29] flex items-center justify-center text-[9px] font-bold text-slate-200"
                          >
                            {m}
                          </div>
                        ))}
                        {project.extraMembers > 0 && (
                          <div className="w-6 h-6 rounded-full bg-[#20273B] border-2 border-[#161B29] flex items-center justify-center text-[9px] font-bold text-slate-400">
                            +{project.extraMembers}
                          </div>
                        )}
                      </div>

                      <button type="button" className="text-slate-500 hover:text-slate-300 transition">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sub-grid: Project Health & Quick Actions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Project Health */}
                <div className="bg-[#121520] border border-[#1E2435] rounded-2xl p-5 space-y-4">
                  <div>
                    <h3 className="text-xs font-bold text-white">Project Health</h3>
                    <p className="text-[10px] text-slate-400">Overall workspace health</p>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                        <span className="text-slate-300 font-medium">On Track</span>
                        <span className="text-slate-500 ml-auto">4 projects</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                        <span className="text-slate-300 font-medium">At Risk</span>
                        <span className="text-slate-500 ml-auto">1 project</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                        <span className="text-slate-300 font-medium">Blocked</span>
                        <span className="text-slate-500 ml-auto">1 project</span>
                      </div>
                    </div>

                    {/* Circular Progress Gauge */}
                    <div className="relative w-24 h-24 flex items-center justify-center">
                      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                        <path
                          className="text-[#1A2030]"
                          strokeWidth="3.5"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                        <path
                          className="text-emerald-400"
                          strokeDasharray="82, 100"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                      </svg>
                      <div className="absolute flex flex-col items-center justify-center text-center">
                        <span className="text-base font-extrabold text-white">82%</span>
                        <span className="text-[8px] text-slate-400 uppercase">Progress</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="bg-[#121520] border border-[#1E2435] rounded-2xl p-5 space-y-3">
                  <div>
                    <h3 className="text-xs font-bold text-white">Quick Actions</h3>
                    <p className="text-[10px] text-slate-400">Common shortcuts</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setActiveModal('create-project')}
                      className="p-3 rounded-xl bg-[#161B29] border border-[#20273B] hover:border-indigo-500/50 hover:bg-[#1A2033] transition text-left space-y-1"
                    >
                      <FolderKanban className="w-4 h-4 text-indigo-400" />
                      <div className="font-semibold text-slate-200">Create Project</div>
                      <div className="text-[10px] text-slate-400">Start a new project &gt;</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveModal('add-task')}
                      className="p-3 rounded-xl bg-[#161B29] border border-[#20273B] hover:border-emerald-500/50 hover:bg-[#1A2033] transition text-left space-y-1"
                    >
                      <CheckSquare className="w-4 h-4 text-emerald-400" />
                      <div className="font-semibold text-slate-200">Add Task</div>
                      <div className="text-[10px] text-slate-400">Create a new task &gt;</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveModal('schedule-meeting')}
                      className="p-3 rounded-xl bg-[#161B29] border border-[#20273B] hover:border-purple-500/50 hover:bg-[#1A2033] transition text-left space-y-1"
                    >
                      <Calendar className="w-4 h-4 text-purple-400" />
                      <div className="font-semibold text-slate-200">Schedule Meeting</div>
                      <div className="text-[10px] text-slate-400">Book a meeting &gt;</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveModal('invite-members')}
                      className="p-3 rounded-xl bg-[#161B29] border border-[#20273B] hover:border-blue-500/50 hover:bg-[#1A2033] transition text-left space-y-1"
                    >
                      <UserPlus className="w-4 h-4 text-blue-400" />
                      <div className="font-semibold text-slate-200">Invite Members</div>
                      <div className="text-[10px] text-slate-400">Add your team &gt;</div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Project Roadmap Visualizer Card */}
              <div className="bg-[#121520] border border-[#1E2435] rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">Project Roadmap</h3>
                    <p className="text-[11px] text-slate-400">Delivery timeline across quarters</p>
                  </div>
                  <button
                    type="button"
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition"
                  >
                    <span>View roadmap</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Timeline Grid */}
                <div className="bg-[#0B0E14] rounded-xl p-4 border border-[#1A2030] space-y-4">
                  {/* Months bar */}
                  <div className="grid grid-cols-4 text-center text-xs font-bold text-slate-400 pb-2 border-b border-[#1A2030]">
                    <div>Sep</div>
                    <div>Oct</div>
                    <div>Nov</div>
                    <div>Dec</div>
                  </div>

                  {/* Swimlane items */}
                  <div className="space-y-3 pt-1">
                    {/* Item 1: Authentication */}
                    <div className="grid grid-cols-4 items-center">
                      <div className="col-span-2">
                        <div className="bg-indigo-600/90 text-white text-[11px] font-semibold py-1.5 px-3 rounded-xl shadow-sm flex items-center gap-1.5 w-11/12">
                          <span>◆</span>
                          <span>Authentication</span>
                        </div>
                      </div>
                    </div>

                    {/* Item 2: Payments */}
                    <div className="grid grid-cols-4 items-center">
                      <div className="col-start-2 col-span-2">
                        <div className="bg-blue-600/90 text-white text-[11px] font-semibold py-1.5 px-3 rounded-xl shadow-sm flex items-center gap-1.5 w-10/12">
                          <span>◆</span>
                          <span>Payments</span>
                        </div>
                      </div>
                    </div>

                    {/* Item 3: Dashboard */}
                    <div className="grid grid-cols-4 items-center">
                      <div className="col-start-3 col-span-2">
                        <div className="bg-emerald-600/90 text-white text-[11px] font-semibold py-1.5 px-3 rounded-xl shadow-sm flex items-center gap-1.5 w-11/12">
                          <span>◆</span>
                          <span>Dashboard</span>
                        </div>
                      </div>
                    </div>

                    {/* Item 4: Mobile App */}
                    <div className="grid grid-cols-4 items-center">
                      <div className="col-start-3 col-span-2 pl-6">
                        <div className="bg-amber-600/90 text-white text-[11px] font-semibold py-1.5 px-3 rounded-xl shadow-sm flex items-center gap-1.5 w-full">
                          <span>◆</span>
                          <span>Mobile App</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Upcoming Meetings List */}
              <div className="bg-[#121520] border border-[#1E2435] rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">Upcoming Meetings</h3>
                    <p className="text-[11px] text-slate-400">Scheduled video calls and standups</p>
                  </div>
                  <button
                    type="button"
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition"
                  >
                    <span>View all</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {UPCOMING_MEETINGS.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-[#161B29] border border-[#1F2639] space-y-2 flex flex-col justify-between"
                    >
                      <div className="flex items-start justify-between">
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                          <Video className="w-4 h-4" />
                        </div>
                        <div className="flex items-center -space-x-1">
                          {m.avatars.map((av, idx) => (
                            <div
                              key={idx}
                              className="w-5 h-5 rounded-full bg-slate-700 border border-[#161B29] flex items-center justify-center text-[8px] font-bold text-slate-300"
                            >
                              {av}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-slate-200 leading-snug">{m.title}</h5>
                        <p className="text-[10px] text-slate-400 mt-1">{m.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column (4 Cols): Today's Tasks & Recent Activity */}
            <div className="lg:col-span-4 space-y-6">
              {/* Today's Tasks */}
              <div className="bg-[#121520] border border-[#1E2435] rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">Today&apos;s Tasks</h3>
                    <p className="text-[11px] text-slate-400">Your prioritized backlog</p>
                  </div>
                  <button
                    type="button"
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition"
                  >
                    <span>View all</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {tasks.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => toggleTask(t.id)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                        t.completed
                          ? 'bg-[#0E111A] border-[#181D2B] opacity-60'
                          : 'bg-[#161B29] border-[#1F2639] hover:border-indigo-500/40'
                      }`}
                    >
                      <button
                        type="button"
                        className={`w-4 h-4 mt-0.5 rounded flex items-center justify-center transition flex-shrink-0 ${
                          t.completed
                            ? 'bg-emerald-500 text-white'
                            : 'border border-slate-600 hover:border-indigo-400'
                        }`}
                      >
                        {t.completed && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>

                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-xs font-medium leading-snug truncate ${
                            t.completed ? 'line-through text-slate-500' : 'text-slate-200'
                          }`}
                        >
                          {t.title}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${t.priorityColor}`}
                          >
                            {t.priority}
                          </span>
                          <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {t.due}
                          </span>
                        </div>
                      </div>

                      <div className="w-5 h-5 rounded-full bg-slate-700 text-[8px] font-bold text-slate-300 flex items-center justify-center flex-shrink-0">
                        {t.assignee}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Activity */}
              <div className="bg-[#121520] border border-[#1E2435] rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">Recent Activity</h3>
                    <p className="text-[11px] text-slate-400">Real-time team events</p>
                  </div>
                  <button
                    type="button"
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition"
                  >
                    <span>View all</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-4">
                  {RECENT_ACTIVITIES.map((act) => (
                    <div key={act.id} className="flex items-start gap-3">
                      <div
                        className={`w-7 h-7 rounded-lg ${act.iconColor} flex items-center justify-center flex-shrink-0 mt-0.5`}
                      >
                        <act.icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 text-xs leading-relaxed">
                        <div>
                          <span className="font-semibold text-slate-200">{act.actor}</span>{' '}
                          <span className="text-slate-400">{act.action}</span>{' '}
                          <span className="font-semibold text-indigo-400">{act.target}</span>
                        </div>
                        <span className="text-[10px] text-slate-500">{act.time}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* ---------------- MODAL / DIALOG ---------------- */}
      {activeModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121520] border border-[#20273B] rounded-2xl w-full max-w-md p-6 space-y-5 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#20273B] pb-3">
              <h3 className="text-sm font-bold capitalize">
                {activeModal.replace('-', ' ')}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Name / Title</label>
                <input
                  type="text"
                  placeholder="e.g. Realtime Notifications Engine"
                  className="w-full bg-[#181D2B] border border-[#262E45] rounded-xl px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Description / Details</label>
                <textarea
                  rows={3}
                  placeholder="Provide scope, requirements, or agenda..."
                  className="w-full bg-[#181D2B] border border-[#262E45] rounded-xl px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-[#181D2B]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
