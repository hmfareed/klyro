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
  User,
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
  LogOut,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/lib/auth-context';



// -------------------------------------------------------------
// Sample Initial Data matching UI Design Mockup
// -------------------------------------------------------------
const INITIAL_PROJECTS = [
  {
    id: 'klyro-website',
    name: 'Klyro Website',
    desc: 'Marketing website and landing pages',
    iconBg: 'bg-[#7C3AED]',
    iconText: 'K',
    progress: 68,
    status: 'In Progress',
    statusColor: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    members: ['FA', 'SW', 'AJ'],
    extraMembers: 0,
  },
  {
    id: 'mobile-app',
    name: 'Mobile App',
    desc: 'iOS & Android application',
    iconBg: 'bg-[#2563EB]',
    iconText: 'M',
    progress: 42,
    status: 'Planning',
    statusColor: 'bg-blue-50 text-blue-600 border-blue-100',
    members: ['FA', 'MA'],
    extraMembers: 0,
  },
  {
    id: 'design-system',
    name: 'Design System',
    desc: 'UI components and design tokens',
    iconBg: 'bg-[#E11D48]',
    iconText: 'D',
    progress: 76,
    status: 'In Progress',
    statusColor: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    members: ['SW', 'AJ'],
    extraMembers: 0,
  },
  {
    id: 'backend-api',
    name: 'Backend API',
    desc: 'Core API services and database',
    iconBg: 'bg-[#059669]',
    iconText: 'B',
    progress: 55,
    status: 'In Progress',
    statusColor: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    members: ['FA', 'AB'],
    extraMembers: 0,
  },
  {
    id: 'ai-assistant',
    name: 'AI Assistant',
    desc: 'AI features and integrations',
    iconBg: 'bg-[#8B5CF6]',
    iconText: 'A',
    progress: 28,
    status: 'Planning',
    statusColor: 'bg-blue-50 text-blue-600 border-blue-100',
    members: ['FA', 'SW'],
    extraMembers: 0,
  },
  {
    id: 'marketing-site',
    name: 'Marketing Site',
    desc: 'Product marketing and docs',
    iconBg: 'bg-[#D97706]',
    iconText: 'M',
    progress: 90,
    status: 'Review',
    statusColor: 'bg-amber-50 text-amber-600 border-amber-100',
    members: ['AJ', 'SW'],
    extraMembers: 0,
  },
];

const INITIAL_TASKS = [
  {
    id: 'task-1',
    title: 'Fix payment webhook handling',
    priority: 'High',
    priorityColor: 'bg-red-50 text-red-600 border-red-100',
    due: 'Today',
    assignee: 'FA',
    completed: false,
  },
  {
    id: 'task-2',
    title: 'Update landing page copy',
    priority: 'Medium',
    priorityColor: 'bg-amber-50 text-amber-600 border-amber-100',
    due: 'Today',
    assignee: 'SW',
    completed: false,
  },
  {
    id: 'task-3',
    title: 'Implement user analytics',
    priority: 'Medium',
    priorityColor: 'bg-amber-50 text-amber-600 border-amber-100',
    due: 'Today',
    assignee: 'AJ',
    completed: false,
  },
  {
    id: 'task-4',
    title: 'Design mobile onboarding',
    priority: 'Low',
    priorityColor: 'bg-blue-50 text-blue-600 border-blue-100',
    due: 'Tomorrow',
    assignee: 'SW',
    completed: false,
  },
  {
    id: 'task-5',
    title: 'Write API documentation',
    priority: 'Medium',
    priorityColor: 'bg-amber-50 text-amber-600 border-amber-100',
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
    iconColor: 'bg-blue-50 text-blue-600',
  },
  {
    id: 'act-2',
    actor: 'Abdul',
    action: 'assigned you',
    target: 'Backend API integration',
    time: '3h ago',
    icon: ArrowRight,
    iconColor: 'bg-purple-50 text-purple-600',
  },
  {
    id: 'act-3',
    actor: 'Mohammed',
    action: 'created a new project',
    target: 'Mobile App',
    time: '5h ago',
    icon: Plus,
    iconColor: 'bg-emerald-50 text-emerald-600',
  },
  {
    id: 'act-4',
    actor: 'Team',
    action: 'had a meeting',
    target: 'Product Planning',
    time: 'Yesterday',
    icon: Video,
    iconColor: 'bg-indigo-50 text-indigo-600',
  },
  {
    id: 'act-5',
    actor: 'You',
    action: 'uploaded a file',
    target: 'Project requirements.pdf',
    time: 'Yesterday',
    icon: FileText,
    iconColor: 'bg-violet-50 text-violet-600',
  },
];

export default function WorkspaceDashboard() {
  const { user, logout } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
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
    <div className="flex h-screen bg-[#F8FAFC] text-slate-900 font-sans antialiased overflow-hidden">
      {/* ---------------- LEFT SIDEBAR ---------------- */}
      <aside className="w-64 flex-shrink-0 bg-white border-r border-[#EDF1F7] flex flex-col justify-between select-none">
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Brand Logo Header */}
          <div className="px-5 py-4 border-b border-[#EDF1F7] flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <Logo size="sm" theme="light" showTagline={false} />
            </Link>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </div>

          {/* Workspace switcher */}
          <div className="px-4 pt-4">
            <button
              type="button"
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-[#EDF1F7] bg-[#F8FAFC] text-xs font-semibold text-slate-700 hover:border-slate-200 transition"
            >
              <span className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center">
                  <Users className="w-3 h-3 text-[#2563EB]" />
                </span>
                Product Team
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>

          {/* Navigation Items */}
          <nav className="p-3 space-y-5 text-[13px]">
            {/* Top Home Link */}
            <div>
              <button
                type="button"
                onClick={() => setActiveNav('Home')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium transition ${
                  activeNav === 'Home'
                    ? 'bg-[#EFF6FF] text-[#2563EB] font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Home className="w-4 h-4" />
                <span>Home</span>
              </button>
            </div>

            {/* Group: WORK */}
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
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
                      ? 'bg-[#EFF6FF] text-[#2563EB] font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <item.icon className="w-4 h-4 text-slate-400" />
                  <span>{item.name}</span>
                </button>
              ))}
            </div>

            {/* Group: DEVELOPMENT */}
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Development
              </div>
              {[
                { name: 'Repositories', icon: GitFork },
                { name: 'Pull Requests', icon: GitBranch },
                { name: 'Issues', icon: AlertCircle },
                { name: 'Deployments', icon: CloudUpload },
              ].map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setActiveNav(item.name)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-lg font-medium transition ${
                    activeNav === item.name
                      ? 'bg-[#EFF6FF] text-[#2563EB] font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <item.icon className="w-4 h-4 text-slate-400" />
                  <span>{item.name}</span>
                </button>
              ))}
            </div>

            {/* Group: COLLABORATE */}
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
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
                      ? 'bg-[#EFF6FF] text-[#2563EB] font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <item.icon className="w-4 h-4 text-slate-400" />
                  <span>{item.name}</span>
                </button>
              ))}
            </div>

            {/* AI Assistant */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setActiveNav('AI Assistant')}
                className={`w-full flex items-center justify-between px-3.5 py-2 rounded-lg font-medium transition ${
                  activeNav === 'AI Assistant'
                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-slate-400" />
                  <span>AI Assistant</span>
                </span>
              </button>
            </div>
          </nav>
        </div>

        {/* Bottom user card */}
        <div className="p-3 border-t border-[#EDF1F7] relative">
          <button
            type="button"
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 transition text-left"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="w-8 h-8 rounded-full object-cover border flex-shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center text-[11px] font-bold text-white flex-shrink-0">
                {user ? user.name.slice(0, 2).toUpperCase() : 'SJ'}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {user ? user.name : 'Sarah Johnson'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {user ? `@${user.username}` : 'Product Manager'}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {/* User popup menu */}
          {userMenuOpen && (
            <div className="absolute bottom-16 left-3 right-3 bg-white border border-[#EDF1F7] rounded-2xl shadow-xl p-2 z-50 space-y-1">
              <div className="px-3 py-2 border-b border-slate-100">
                <div className="text-xs font-bold text-slate-900">{user?.name || 'Sarah Johnson'}</div>
                <div className="text-[11px] text-slate-400">{user?.email || 'user@klyro.dev'}</div>
              </div>
              <Link
                href="/onboarding"
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-xl transition"
              >
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>Edit Profile</span>
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-xl transition"
              >
                <LogOut className="w-3.5 h-3.5 text-rose-500" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </aside>


      {/* ---------------- MAIN CONTENT AREA ---------------- */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#F8FAFC]">
        {/* Top Navbar */}
        <header className="h-16 border-b border-[#EDF1F7] px-6 flex items-center justify-between flex-shrink-0 bg-white">
          {/* Quick Search */}
          <div className="relative w-96">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search anything..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#F1F5F9] border border-transparent rounded-xl pl-10 pr-16 py-2 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] transition"
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400 bg-white border border-slate-200 rounded-md px-1.5 py-0.5">
              ⌘K
            </kbd>
          </div>

          {/* User & Notification Controls */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              aria-label="Help"
            >
              <HelpCircle className="w-5 h-5" />
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
              </button>

              {/* Notification Popover */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-[#EDF1F7] rounded-2xl shadow-xl p-4 z-50">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-900">Notifications</span>
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-3 pt-3 text-xs">
                    <div className="p-2 rounded-lg bg-slate-50 text-slate-600">
                      <span className="text-[#2563EB] font-semibold">Sarah Williams</span> merged PR #42 into staging.
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 text-slate-600">
                      Meeting <span className="text-emerald-600 font-semibold">Engineering Sync</span> starts in 2 hours.
                    </div>
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              aria-label="Settings"
            >
              <Settings className="w-5 h-5" />
            </button>

            {/* Avatars + profile */}
            <div className="flex items-center gap-3 pl-3 border-l border-slate-100">
              <div className="flex items-center -space-x-2">
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 border-2 border-white flex items-center justify-center text-[9px] font-bold text-white">
                  FA
                </div>
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-emerald-400 to-teal-500 border-2 border-white flex items-center justify-center text-[9px] font-bold text-white">
                  SW
                </div>
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-400 to-orange-500 border-2 border-white flex items-center justify-center text-[9px] font-bold text-white">
                  SJ
                </div>
              </div>
              <div className="flex items-center">
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="w-7 h-7 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#2563EB] text-white flex items-center justify-center text-[10px] font-bold">
                    {user ? user.name.slice(0, 2).toUpperCase() : 'SJ'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Scrollable Body */}
        <main className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* 1. Welcome */}
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
              Good morning, {user ? user.name.split(' ')[0] : 'Sarah'} <span>👋</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Here&apos;s what&apos;s happening across your workspace today.
            </p>
          </div>


          {/* 2. Key Metrics 4-Card Row — compact so Project Overview fits like reference */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Active Projects */}
            <div className="bg-white border border-[#EDF1F7] rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <div className="flex items-center gap-1.5">
                <FolderKanban className="w-3.5 h-3.5 text-[#2563EB]" />
                <span className="text-[11px] font-medium text-slate-500">Active Projects</span>
              </div>
              <div className="text-2xl leading-8 font-bold text-slate-900 tracking-tight mt-1.5">6</div>
              <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 mt-0.5">
                <span>↑</span>
                <span>2 this week</span>
              </div>
            </div>

            {/* Open Tasks */}
            <div className="bg-white border border-[#EDF1F7] rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <div className="flex items-center gap-1.5">
                <CheckSquare className="w-3.5 h-3.5 text-[#2563EB]" />
                <span className="text-[11px] font-medium text-slate-500">Open Tasks</span>
              </div>
              <div className="text-2xl leading-8 font-bold text-slate-900 tracking-tight mt-1.5">23</div>
              <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 mt-0.5">
                <span>↓</span>
                <span>5 completed</span>
              </div>
            </div>

            {/* Upcoming Meetings */}
            <div className="bg-white border border-[#EDF1F7] rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#2563EB]" />
                <span className="text-[11px] font-medium text-slate-500">Upcoming Meetings</span>
              </div>
              <div className="text-2xl leading-8 font-bold text-slate-900 tracking-tight mt-1.5">3</div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5">Next: 2h 30m</div>
            </div>

            {/* Team Members */}
            <div className="bg-white border border-[#EDF1F7] rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <div className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#2563EB]" />
                <span className="text-[11px] font-medium text-slate-500">Team Members</span>
              </div>
              <div className="text-2xl leading-8 font-bold text-slate-900 tracking-tight mt-1.5">8</div>
              <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 mt-0.5">
                <span>↑</span>
                <span>1 joined</span>
              </div>
            </div>
          </div>

          {/* 3. Main Dashboard Grid (3 Columns) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left & Center Section (8 Cols) */}
            <div className="lg:col-span-8 space-y-6">
              {/* Project Overview Card — exact match to reference, compact sizing */}
              <div className="bg-white border border-[#EDF1F7] rounded-2xl px-5 py-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <div className="flex items-center justify-between pb-3">
                  <h2 className="text-[16px] font-bold text-slate-900 tracking-tight">Project Overview</h2>
                  <button
                    type="button"
                    className="text-[13px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1 transition"
                  >
                    <span>View all</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Projects list — 6 rows like reference */}
                <div>
                  {INITIAL_PROJECTS.map((project) => (
                    <div
                      key={project.id}
                      className="flex items-center gap-3 py-[9px]"
                    >
                      {/* Icon + titles */}
                      <div className="flex items-center gap-3 w-[228px] flex-shrink-0 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl ${project.iconBg} flex items-center justify-center font-bold text-[15px] text-white shadow-sm flex-shrink-0`}
                        >
                          {project.iconText}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900 truncate leading-tight">
                            {project.name}
                          </h4>
                          <p className="text-xs text-slate-500 truncate leading-tight mt-0.5">{project.desc}</p>
                        </div>
                      </div>

                      {/* Blue bar + percentage */}
                      <div className="flex items-center gap-2.5 flex-1 min-w-[120px]">
                        <div className="w-full max-w-[190px] bg-[#E9EEF5] rounded-full h-[7px] overflow-hidden">
                          <div
                            className="bg-[#2563EB] h-[7px] rounded-full transition-all"
                            style={{ width: `${project.progress}%` }}
                          />
                        </div>
                        <span className="text-[13px] font-medium text-slate-500 w-10 text-right flex-shrink-0 tabular-nums">
                          {project.progress}%
                        </span>
                      </div>

                      {/* Status pill */}
                      <div className="w-[92px] flex-shrink-0 flex justify-center">
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${project.statusColor}`}
                        >
                          {project.status}
                        </span>
                      </div>

                      {/* Team Avatars — solid gray like reference */}
                      <div className="flex items-center -space-x-2 flex-shrink-0">
                        {project.members.map((m, idx) => (
                          <div
                            key={idx}
                            className="w-7 h-7 rounded-full bg-[#9CA3AF] border-2 border-white flex items-center justify-center text-[9px] font-semibold text-white"
                          >
                            {m}
                          </div>
                        ))}
                        {project.extraMembers > 0 && (
                          <div className="w-7 h-7 rounded-full bg-slate-100 border-2 border-white flex items-center justify-center text-[9px] font-semibold text-slate-500">
                            +{project.extraMembers}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sub-grid: Project Health & Quick Actions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Project Health */}
                <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5 space-y-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                  <div>
                    <h3 className="text-[13px] font-bold text-slate-900">Project Health</h3>
                    <p className="text-[11px] text-slate-500">Overall workspace health</p>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <span className="text-slate-700 font-medium">On Track</span>
                        <span className="text-slate-400 ml-2">4 projects</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                        <span className="text-slate-700 font-medium">At Risk</span>
                        <span className="text-slate-400 ml-2">1 project</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                        <span className="text-slate-700 font-medium">Blocked</span>
                        <span className="text-slate-400 ml-2">1 project</span>
                      </div>
                    </div>

                    {/* Circular Progress Gauge */}
                    <div className="relative w-24 h-24 flex items-center justify-center">
                      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                        <path
                          className="text-slate-100"
                          strokeWidth="3.5"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                        <path
                          className="text-emerald-500"
                          strokeDasharray="82, 100"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                      </svg>
                      <div className="absolute flex flex-col items-center justify-center text-center">
                        <span className="text-base font-extrabold text-slate-900">82%</span>
                        <span className="text-[8px] text-slate-400 uppercase">Progress</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5 space-y-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                  <div>
                    <h3 className="text-[13px] font-bold text-slate-900">Quick Actions</h3>
                    <p className="text-[11px] text-slate-500">Common shortcuts</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setActiveModal('create-project')}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-[#2563EB]/40 hover:bg-[#EFF6FF] transition text-left space-y-1"
                    >
                      <FolderKanban className="w-4 h-4 text-[#2563EB]" />
                      <div className="font-semibold text-slate-900">Create Project</div>
                      <div className="text-[10px] text-slate-500">Start a new project &gt;</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveModal('add-task')}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-emerald-500/40 hover:bg-emerald-50 transition text-left space-y-1"
                    >
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                      <div className="font-semibold text-slate-900">Add Task</div>
                      <div className="text-[10px] text-slate-500">Create a new task &gt;</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveModal('schedule-meeting')}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-purple-500/40 hover:bg-purple-50 transition text-left space-y-1"
                    >
                      <Calendar className="w-4 h-4 text-purple-600" />
                      <div className="font-semibold text-slate-900">Schedule Meeting</div>
                      <div className="text-[10px] text-slate-500">Book a meeting &gt;</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveModal('invite-members')}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-blue-500/40 hover:bg-blue-50 transition text-left space-y-1"
                    >
                      <UserPlus className="w-4 h-4 text-blue-600" />
                      <div className="font-semibold text-slate-900">Invite Members</div>
                      <div className="text-[10px] text-slate-500">Add your team &gt;</div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Project Roadmap Visualizer Card */}
              <div className="bg-white border border-[#EDF1F7] rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-[15px] font-bold text-slate-900">Project Roadmap</h3>
                    <p className="text-[11px] text-slate-500">Delivery timeline across quarters</p>
                  </div>
                  <button
                    type="button"
                    className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1 transition"
                  >
                    <span>View roadmap</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Timeline Grid */}
                <div className="bg-[#F8FAFC] rounded-xl p-4 border border-slate-100 space-y-4">
                  {/* Months bar */}
                  <div className="grid grid-cols-4 text-center text-xs font-bold text-slate-500 pb-2 border-b border-slate-200">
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
              <div className="bg-white border border-[#EDF1F7] rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-bold text-slate-900">Upcoming Meetings</h3>
                  <button
                    type="button"
                    className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1 transition"
                  >
                    <span>View all</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-3">
                  {UPCOMING_MEETINGS.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-2 flex items-center gap-3"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                        <Video className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h5 className="text-[13px] font-semibold text-slate-900 leading-snug truncate">{m.title}</h5>
                        <p className="text-[11px] text-slate-500 mt-0.5">{m.time}</p>
                      </div>
                      <div className="flex items-center -space-x-1.5 flex-shrink-0">
                        {m.avatars.map((av, idx) => (
                          <div
                            key={idx}
                            className="w-6 h-6 rounded-full bg-gradient-to-tr from-slate-400 to-slate-500 border-2 border-white flex items-center justify-center text-[8px] font-bold text-white"
                          >
                            {av}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column (4 Cols): Today's Tasks & Recent Activity */}
            <div className="lg:col-span-4 space-y-6">
              {/* Today's Tasks */}
              <div className="bg-white border border-[#EDF1F7] rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-bold text-slate-900">Today&apos;s Tasks</h3>
                  <button
                    type="button"
                    className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1 transition"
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
                          ? 'bg-slate-50 border-slate-100 opacity-60'
                          : 'bg-white border-slate-100 hover:border-[#2563EB]/40 hover:shadow-sm'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center transition flex-shrink-0 ${
                          t.completed
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-300 hover:border-[#2563EB]'
                        }`}
                      >
                        {t.completed && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>

                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-[13px] font-medium leading-snug ${
                            t.completed ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {t.title}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${t.priorityColor}`}
                          >
                            {t.priority}
                          </span>
                          <span className="text-[11px] text-slate-400">{t.due}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Activity */}
              <div className="bg-white border border-[#EDF1F7] rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-bold text-slate-900">Recent Activity</h3>
                  <button
                    type="button"
                    className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1 transition"
                  >
                    <span>View all</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-4">
                  {RECENT_ACTIVITIES.map((act) => (
                    <div key={act.id} className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-full ${act.iconColor} flex items-center justify-center flex-shrink-0`}
                      >
                        <act.icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 text-xs leading-relaxed min-w-0">
                        <div className="text-[12px]">
                          <span className="font-semibold text-slate-900">{act.actor}</span>{' '}
                          <span className="text-slate-500">{act.action}</span>{' '}
                          <span className="font-medium text-slate-700">{act.target}</span>
                        </div>
                        <span className="text-[11px] text-slate-400">{act.time}</span>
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
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-5 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold capitalize">
                {activeModal.replace('-', ' ')}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">Name / Title</label>
                <input
                  type="text"
                  placeholder="e.g. Realtime Notifications Engine"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Description / Details</label>
                <textarea
                  rows={3}
                  placeholder="Provide scope, requirements, or agenda..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-700 bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] shadow-md"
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
