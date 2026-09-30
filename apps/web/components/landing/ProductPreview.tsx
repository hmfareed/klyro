import React from 'react';
import {
  Home,
  Layers,
  CheckSquare,
  GitPullRequest,
  Calendar,
  Users,
  MessageSquare,
  Video,
  HardDrive,
  Sparkles,
  Search,
  Bell,
  Settings,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  ArrowRight,
  Globe,
  Smartphone,
  Palette,
  Database,
  Megaphone,
  Clock,
  Compass,
} from 'lucide-react';
import { SarahAvatar } from './Avatars';
import { Logo } from '@/components/Logo';

/* 
 * Klyro Hero Product Preview — Source of Truth: media_1790262025436.png
 * Realistic enterprise dashboard representing the full Klyro workspace in light mode.
 * All project names, subtitles, progress bars, meeting details, tasks, and KPI cards display completely.
 */

interface ProjectItem {
  name: string;
  desc: string;
  progress: number;
  status: 'In Progress' | 'Planning' | 'Review';
  color: string;
  bgColor: string;
  barColor: string;
  icon: React.ElementType;
  avatars: { bg: string; text: string; initial: string }[];
}

const PROJECTS: ProjectItem[] = [
  {
    name: 'Klyro Website',
    desc: 'Marketing website and landing pages',
    progress: 68,
    status: 'In Progress',
    color: '#2563EB',
    bgColor: '#EFF6FF',
    barColor: '#10B981', // emerald green in reference
    icon: Globe,
    avatars: [
      { bg: '#DBEAFE', text: '#1E40AF', initial: 'S' },
      { bg: '#FCE7F3', text: '#9D174D', initial: 'A' },
    ],
  },
  {
    name: 'Mobile App',
    desc: 'iOS & Android application',
    progress: 42,
    status: 'Planning',
    color: '#3B82F6',
    bgColor: '#EFF6FF',
    barColor: '#2563EB', // blue in reference
    icon: Smartphone,
    avatars: [
      { bg: '#FEF3C7', text: '#92400E', initial: 'J' },
      { bg: '#E0E7FF', text: '#3730A3', initial: 'L' },
    ],
  },
  {
    name: 'Design System',
    desc: 'UI components and design tokens',
    progress: 76,
    status: 'In Progress',
    color: '#EF4444',
    bgColor: '#FEE2E2',
    barColor: '#0284C7', // sky blue in reference
    icon: Palette,
    avatars: [
      { bg: '#FCE7F3', text: '#9D174D', initial: 'E' },
      { bg: '#DBEAFE', text: '#1E40AF', initial: 'S' },
    ],
  },
  {
    name: 'Backend API',
    desc: 'Core API services and database',
    progress: 55,
    status: 'In Progress',
    color: '#10B981',
    bgColor: '#D1FAE5',
    barColor: '#2563EB', // blue in reference
    icon: Database,
    avatars: [
      { bg: '#DCFCE7', text: '#166534', initial: 'A' },
      { bg: '#FEF3C7', text: '#92400E', initial: 'K' },
    ],
  },
  {
    name: 'AI Assistant',
    desc: 'AI features and integrations',
    progress: 28,
    status: 'Planning',
    color: '#8B5CF6',
    bgColor: '#F3E8FF',
    barColor: '#2563EB', // blue in reference
    icon: Sparkles,
    avatars: [
      { bg: '#DBEAFE', text: '#1E40AF', initial: 'S' },
      { bg: '#FCE7F3', text: '#9D174D', initial: 'M' },
    ],
  },
  {
    name: 'Marketing Site',
    desc: 'Product marketing and docs',
    progress: 90,
    status: 'Review',
    color: '#F59E0B',
    bgColor: '#FEF3C7',
    barColor: '#0D9488', // teal in reference
    icon: Megaphone,
    avatars: [
      { bg: '#DCFCE7', text: '#166534', initial: 'R' },
      { bg: '#FEF3C7', text: '#92400E', initial: 'T' },
    ],
  },
];

interface TaskItem {
  title: string;
  priority: 'High' | 'Medium' | 'Low';
  priorityColor: string;
  due: string;
  circleColor: string;
  checked?: boolean;
}

const TASKS: TaskItem[] = [
  {
    title: 'Fix payment webhook handling',
    priority: 'High',
    priorityColor: 'text-[#DC2626] bg-[#FEE2E2]',
    due: 'Today',
    circleColor: 'border-primary',
    checked: false,
  },
  {
    title: 'Update landing page copy',
    priority: 'Medium',
    priorityColor: 'text-[#D97706] bg-[#FEF3C7]',
    due: 'Today',
    circleColor: 'border-[#0D9488]',
    checked: false,
  },
  {
    title: 'Implement user analytics',
    priority: 'Medium',
    priorityColor: 'text-[#D97706] bg-[#FEF3C7]',
    due: 'Today',
    circleColor: 'border-[#0D9488]',
    checked: false,
  },
  {
    title: 'Design mobile onboarding',
    priority: 'Low',
    priorityColor: 'text-[#059669] bg-[#D1FAE5]',
    due: 'Tomorrow',
    circleColor: 'border-[#10B981]',
    checked: false,
  },
  {
    title: 'Write API documentation',
    priority: 'Medium',
    priorityColor: 'text-[#D97706] bg-[#FEF3C7]',
    due: 'Tomorrow',
    circleColor: 'border-primary bg-primary',
    checked: true,
  },
];

const MEETINGS = [
  {
    title: 'Weekly Engineering Sync',
    time: 'Today · 10:00 AM – 11:00 AM',
    color: '#2563EB',
    bgColor: '#EFF6FF',
    icon: Video,
    avatars: [
      { bg: '#DBEAFE', text: '#1E40AF', initial: 'S' },
      { bg: '#DCFCE7', text: '#166534', initial: 'A' },
    ],
  },
  {
    title: 'Design Review',
    time: 'Today · 2:00 PM – 3:00 PM',
    color: '#E11D48',
    bgColor: '#FFE4E6',
    icon: Palette,
    avatars: [
      { bg: '#FCE7F3', text: '#9D174D', initial: 'E' },
      { bg: '#FEF3C7', text: '#92400E', initial: 'J' },
    ],
  },
  {
    title: 'Product Planning',
    time: 'Tomorrow · 11:00 AM – 12:00 PM',
    color: '#0D9488',
    bgColor: '#CCFBF1',
    icon: Calendar,
    avatars: [
      { bg: '#DBEAFE', text: '#1E40AF', initial: 'S' },
      { bg: '#E0E7FF', text: '#3730A3', initial: 'M' },
    ],
  },
];

const ACTIVITIES = [
  {
    user: 'Sarah',
    action: 'completed',
    target: 'Design system components',
    time: '2h ago',
    avatar: { bg: '#DBEAFE', text: '#1E40AF', initial: 'S' },
  },
  {
    user: 'Abdul',
    action: 'assigned you',
    target: 'Backend API integration',
    time: '3h ago',
    avatar: { bg: '#DCFCE7', text: '#166534', initial: 'A' },
  },
  {
    user: 'Mohammed',
    action: 'created a new project',
    target: 'Mobile App',
    time: '5h ago',
    avatar: { bg: '#FEF3C7', text: '#92400E', initial: 'M' },
  },
  {
    user: 'Team',
    action: 'had a meeting',
    target: 'Product Planning',
    time: 'Yesterday',
    avatar: { bg: '#E0E7FF', text: '#3730A3', initial: 'T' },
  },
  {
    user: 'You',
    action: 'uploaded a file',
    target: 'Project requirements.pdf',
    time: 'Yesterday',
    avatar: { bg: '#FCE7F3', text: '#9D174D', initial: 'Y' },
  },
];

export function ProductPreview() {
  return (
    <div className="relative w-full">
      {/* Container card matching 18px radius, subtle border and shadow */}
      <div className="animate-preview overflow-hidden rounded-[18px] border border-[#E3E9F2] bg-white shadow-[0_20px_60px_rgba(15,23,42,0.08)]">
        <div className="flex flex-col lg:flex-row min-h-[580px]">
          
          {/* SIDEBAR — Crisp, clean width allowing the main dashboard to open up */}
          <aside className="w-full lg:w-[165px] shrink-0 border-b lg:border-b-0 lg:border-r border-line-soft bg-white p-3 flex flex-col justify-between">
            <div>
              {/* Sidebar Header */}
              <div className="flex items-center justify-between px-1 pb-3">
                <Logo size="xs" theme="light" showTagline={false} />
                <button type="button" aria-label="Collapse sidebar" className="text-slate-400 hover:text-ink-secondary">
                  <ChevronLeft className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
              </div>

              {/* Workspace Switcher */}
              <div className="mt-1">
                <button
                  type="button"
                  className="w-full flex items-center justify-between rounded-lg border border-line bg-surface-sunken px-2 py-1.5 text-left text-[11px] font-medium text-ink-nav hover:bg-slate-100 transition"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
                    <span className="truncate">Product Team</span>
                  </div>
                  <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>
              </div>

              {/* Nav Sections */}
              <nav className="mt-3.5 space-y-3 px-0.5" aria-label="Sidebar navigation">
                {/* Home item */}
                <div>
                  <div className="flex items-center gap-2 rounded-lg bg-primary-soft px-2.5 py-1.5 text-[11px] font-semibold text-primary">
                    <Home className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>Home</span>
                  </div>
                </div>

                {/* WORK Group */}
                <div>
                  <div className="mb-1 px-2 text-[8.5px] font-bold tracking-[0.08em] text-slate-400">WORK</div>
                  <div className="space-y-0.5">
                    {[
                      { name: 'Projects', icon: Layers },
                      { name: 'Tasks', icon: CheckSquare },
                      { name: 'Roadmaps', icon: GitPullRequest },
                      { name: 'Calendar', icon: Calendar },
                    ].map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[10.5px] font-medium text-slate-500 hover:bg-surface-sunken hover:text-ink-nav cursor-pointer transition"
                      >
                        <item.icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
                        <span>{item.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* COLLABORATE Group */}
                <div>
                  <div className="mb-1 px-2 text-[8.5px] font-bold tracking-[0.08em] text-slate-400">COLLABORATE</div>
                  <div className="space-y-0.5">
                    {[
                      { name: 'Teams', icon: Users },
                      { name: 'Chat', icon: MessageSquare },
                      { name: 'Meetings', icon: Video },
                      { name: 'Drive', icon: HardDrive },
                    ].map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[10.5px] font-medium text-slate-500 hover:bg-surface-sunken hover:text-ink-nav cursor-pointer transition"
                      >
                        <item.icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
                        <span>{item.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* AI Assistant */}
                <div>
                  <div className="flex items-center justify-between rounded-lg px-2 py-1.5 text-[10.5px] font-medium text-slate-500 hover:bg-surface-sunken hover:text-ink-nav cursor-pointer transition">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6] shrink-0" strokeWidth={2} />
                      <span>AI Assistant</span>
                    </div>
                    <ChevronRight className="w-3 h-3 text-[#CBD5E1]" />
                  </div>
                </div>
              </nav>
            </div>

            {/* User Profile at bottom */}
            <div className="mt-3.5 border-t border-line-soft pt-2 px-0.5">
              <div className="flex items-center justify-between cursor-pointer rounded-lg p-1 hover:bg-surface-sunken transition">
                <div className="flex items-center gap-2 min-w-0">
                  <SarahAvatar size={24} />
                  <div className="min-w-0">
                    <div className="truncate text-[10.5px] font-bold text-ink-primary">Sarah Johnson</div>
                    <div className="truncate text-[8.5px] text-[#718096]">Product Manager</div>
                  </div>
                </div>
                <ChevronRight className="w-3 h-3 text-[#CBD5E1] shrink-0" />
              </div>
            </div>
          </aside>

          {/* MAIN DASHBOARD CONTENT */}
          <main className="flex-1 bg-surface-sunken min-w-0 p-3 sm:p-4.5 flex flex-col gap-3.5">
            
            {/* Top Bar: Search & Utility Actions */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 max-w-[360px] relative">
                <div className="flex items-center justify-between rounded-lg border border-line bg-white px-3 py-1.5 text-[11px] text-slate-400 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <Search className="w-3.5 h-3.5 text-slate-400" strokeWidth={2} />
                    <span>Search anything...</span>
                  </div>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
                    ⌘K
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 text-slate-500">
                <button type="button" aria-label="Compass" className="flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-white hover:text-primary transition shadow-2xs">
                  <Compass className="w-3.5 h-3.5" />
                </button>
                <button type="button" aria-label="Notifications" className="relative flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-white hover:text-primary transition shadow-2xs">
                  <Bell className="w-3.5 h-3.5" />
                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
                </button>
                <button type="button" aria-label="Settings" className="flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-white hover:text-primary transition shadow-2xs">
                  <Settings className="w-3.5 h-3.5" />
                </button>
                <SarahAvatar size={28} />
              </div>
            </div>

            {/* Greeting */}
            <div>
              <h2 className="text-[17px] font-bold tracking-tight text-ink-primary">
                Good morning, Sarah 👋
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Here&apos;s what&apos;s happening across your workspace today.
              </p>
            </div>

            {/* Dashboard Sub-grid: Left Column (Project Overview & Meetings) & Right Column (Tasks & Activity) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
              
              {/* LEFT COLUMN: Project Overview & Upcoming Meetings (~58-60%) */}
              <div className="md:col-span-7 flex flex-col gap-3 min-w-0">
                
                {/* Project Overview */}
                <div className="rounded-[12px] border border-line bg-white p-3 sm:p-3.5 shadow-2xs">
                  <div className="flex items-center justify-between pb-2 border-b border-line-soft">
                    <span className="text-[12px] font-bold text-ink-primary">Project Overview</span>
                    <button type="button" className="text-[10px] font-semibold text-primary hover:text-primary-hover flex items-center gap-0.5">
                      View all <ArrowRight className="w-2.5 h-2.5" />
                    </button>
                  </div>

                  <div className="divide-y divide-[#F1F5F9]">
                    {PROJECTS.map((proj) => (
                      <div key={proj.name} className="py-2 first:pt-1 last:pb-0 flex items-center gap-1.5 min-w-0">
                        {/* Icon */}
                        <div
                          style={{ backgroundColor: proj.bgColor, color: proj.color }}
                          className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 shadow-2xs"
                        >
                          <proj.icon className="w-3 h-3" />
                        </div>
                        {/* Titles — flexible + truncated so nothing overlaps */}
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] font-semibold text-ink-primary leading-tight truncate">
                            {proj.name}
                          </div>
                          <div className="text-[8px] text-[#718096] leading-tight truncate mt-px">
                            {proj.desc}
                          </div>
                        </div>
                        {/* Short bar + percentage — directly beside titles */}
                        <div className="flex items-center gap-1 shrink-0">
                          <div className="w-10 h-[3.5px] bg-[#E2E8F0] rounded-full overflow-hidden shrink-0">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${proj.progress}%`, backgroundColor: proj.barColor }}
                            />
                          </div>
                          <span className="text-[8px] font-semibold text-slate-500 w-6 shrink-0 tabular-nums text-right">
                            {proj.progress}%
                          </span>
                        </div>
                        {/* Status badge */}
                        <span
                          className={`px-2 py-px rounded-full text-[7.5px] font-semibold whitespace-nowrap shrink-0 ${
                            proj.status === 'In Progress'
                              ? 'bg-[#ECFDF5] text-[#059669]'
                              : proj.status === 'Planning'
                              ? 'bg-primary-soft text-primary'
                              : 'bg-[#FEF3C7] text-[#D97706]'
                          }`}
                        >
                          {proj.status}
                        </span>
                        {/* Avatars */}
                        <div className="hidden sm:flex -space-x-1 items-center shrink-0">
                          {proj.avatars.map((av, idx) => (
                            <div
                              key={idx}
                              style={{ backgroundColor: av.bg, color: av.text }}
                              className="w-4 h-4 rounded-full ring-1 ring-white flex items-center justify-center text-[6.5px] font-bold"
                            >
                              {av.initial}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Upcoming Meetings */}
                <div className="rounded-[12px] border border-line bg-white p-3 sm:p-3.5 shadow-2xs">
                  <div className="flex items-center justify-between pb-2 border-b border-line-soft">
                    <span className="text-[12px] font-bold text-ink-primary">Upcoming Meetings</span>
                    <button type="button" className="text-[10px] font-semibold text-primary hover:text-primary-hover flex items-center gap-0.5">
                      View all <ArrowRight className="w-2.5 h-2.5" />
                    </button>
                  </div>

                  <div className="mt-2.5 space-y-2">
                    {MEETINGS.map((meeting) => (
                      <div
                        key={meeting.title}
                        className="flex items-center justify-between rounded-lg border border-line p-2 hover:bg-surface-sunken transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div
                            style={{ backgroundColor: meeting.bgColor, color: meeting.color }}
                            className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                          >
                            <meeting.icon className="w-3 h-3" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-ink-primary leading-tight whitespace-nowrap">
                              {meeting.title}
                            </div>
                            <div className="flex items-center gap-1 text-[8.5px] text-[#718096] mt-0.5 whitespace-nowrap">
                              <Clock className="w-2.5 h-2.5" />
                              <span>{meeting.time}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex -space-x-1.5 items-center">
                            {meeting.avatars.map((av, idx) => (
                              <div
                                key={idx}
                                style={{ backgroundColor: av.bg, color: av.text }}
                                className="w-4 h-4 rounded-full ring-1 ring-white flex items-center justify-center text-[7px] font-bold"
                              >
                                {av.initial}
                              </div>
                            ))}
                          </div>
                          <ChevronRight className="w-3 h-3 text-[#CBD5E1]" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              {/* RIGHT COLUMN: Today's Tasks & Recent Activity (~40-42%) */}
              <div className="md:col-span-5 flex flex-col gap-3 min-w-0">
                
                {/* Today's Tasks */}
                <div className="rounded-[12px] border border-line bg-white p-3 sm:p-3.5 shadow-2xs">
                  <div className="flex items-center justify-between pb-2 border-b border-line-soft">
                    <span className="text-[12px] font-bold text-ink-primary">Today&apos;s Tasks</span>
                    <button type="button" className="text-[10px] font-semibold text-primary hover:text-primary-hover flex items-center gap-0.5">
                      View all <ArrowRight className="w-2.5 h-2.5" />
                    </button>
                  </div>

                  <div className="divide-y divide-[#F1F5F9]">
                    {TASKS.map((task) => (
                      <div key={task.title} className="py-2.5 first:pt-1 last:pb-0 flex items-start gap-2.5">
                        {/* Radio / check circle */}
                        <div className="pt-0.5 shrink-0">
                          <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${task.circleColor}`}>
                            {task.checked && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                        </div>
                        {/* Content: Title on line 1, Badges on line 2 */}
                        <div className="min-w-0 flex-1">
                          <div className="text-[10.5px] font-medium text-[#1E293B] leading-tight">
                            {task.title}
                          </div>
                          <div className="mt-1 flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full text-[8px] font-semibold whitespace-nowrap ${task.priorityColor}`}>
                              ● {task.priority}
                            </span>
                            <span className="flex items-center gap-1 text-[8.5px] text-[#718096]">
                              <Clock className="w-2.5 h-2.5 text-slate-400" />
                              {task.due}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Activity */}
                <div className="rounded-[12px] border border-line bg-white p-3 sm:p-3.5 shadow-2xs">
                  <div className="flex items-center justify-between pb-2 border-b border-line-soft">
                    <span className="text-[12px] font-bold text-ink-primary">Recent Activity</span>
                    <button type="button" className="text-[10px] font-semibold text-primary hover:text-primary-hover flex items-center gap-0.5">
                      View all <ArrowRight className="w-2.5 h-2.5" />
                    </button>
                  </div>

                  <div className="mt-2 space-y-2.5">
                    {ACTIVITIES.map((act, idx) => (
                      <div key={idx} className="flex items-start justify-between gap-2 text-[9px] text-ink-secondary">
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <div
                            style={{ backgroundColor: act.avatar.bg, color: act.avatar.text }}
                            className="w-4.5 h-4.5 rounded-full ring-1 ring-white flex items-center justify-center text-[7.5px] font-bold shrink-0 mt-0.5"
                          >
                            {act.avatar.initial}
                          </div>
                          <div className="min-w-0 flex-1 leading-tight">
                            <span className="font-semibold text-ink-primary">{act.user}</span>{' '}
                            <span className="text-slate-500">{act.action}</span>
                            <div className="font-medium text-primary truncate mt-0.5">{act.target}</div>
                          </div>
                        </div>
                        <span className="text-[8px] text-slate-400 shrink-0 whitespace-nowrap pt-0.5">{act.time}</span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

            </div>

          </main>
        </div>
      </div>
    </div>
  );
}
