'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Home,
  FolderKanban,
  CheckSquare,
  GitBranch,
  Calendar,
  Users,
  MessageSquare,
  HardDrive,
  Search,
  HelpCircle,
  Settings,
  ChevronDown,
  MapPin,
  Clock,
  CalendarDays,
  BadgeCheck,
  Pencil,
  BellRing,
  ShieldCheck,
  Phone,
  Globe,
  ArrowRight,
  LogOut,
  User as UserIcon,
  UserCircle2,
  PanelLeft,
  LayoutGrid,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Logo } from '@/components/Logo';
import { AccountSwitcher } from '@/components/accounts/AccountSwitcher';
import { ProfileTeamsView } from './ProfileTeamsView';
import { ProfilePeopleView } from './ProfilePeopleView';
import { CreateOrgTeamDialog } from '@/components/teams/CreateOrgTeamDialog';
import { KlyroAvatar } from './KlyroAvatar';
import { SocialIconRow, SocialLinksManager } from './SocialLinks';
import { FollowButton } from './FollowButton';
import { FollowListModal } from './FollowListModal';
import { FollowRequestsCard } from './FollowRequestsCard';
import { ConnectedAccountsCard } from './ConnectedAccountsCard';
import { ProfileMenu } from './ProfileMenu';
import { AddToTeamModal } from './AddToTeamModal';
import { TeamsSection } from './TeamsSection';
import { TeamInvitationsCard } from './TeamInvitationsCard';
import { AchievementsCard, OtherAchievements } from './Achievements';
import { SkillsSection } from './Skills';
import { MessageButton } from './Messaging';
import { ProfileSettingsModal } from './ProfileSettings';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { cachedGet, invalidateCached } from '@/lib/cached-fetch';
import {
  ProfileStats,
  RecentProjects,
  ProjectsPanel,
  RoadmapsPanel,
  TasksPanel,
  SharedProjectsCard,
  SharedRoadmapsCard,
  RecentActivity,
  ActivityPanel,
  ActivityPrivacyCard,
} from './ProfileContent';

const TABS = ['Overview', 'Projects', 'Roadmaps', 'Tasks', 'Teams', 'Activity'];

function formatDate(d?: string | Date) {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function memberDuration(since?: string | Date) {
  if (!since) return '';
  const dt = new Date(since).getTime();
  if (Number.isNaN(dt)) return '';
  const months = Math.max(0, Math.floor((Date.now() - dt) / (30 * 24 * 3600 * 1000)));
  if (months < 1) return 'Joined this month';
  if (months === 1) return 'Member for 1 month';
  if (months < 12) return `Member for ${months} months`;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  return rem === 0 ? `Member for ${years} year${years > 1 ? 's' : ''}` : `Member for ${years}y ${rem}m`;
}

export function ProfileClient({ username }: { username: string }) {
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState(0);
  const [activeTab, setActiveTab] = useState('Overview');
  const [settingsSection, setSettingsSection] = useState<string | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [socialLinks, setSocialLinks] = useState<any[]>([]);
  const [followRel, setFollowRel] = useState<{ isFollowing: boolean; status: string | null } | null>(null);
  const [followListTab, setFollowListTab] = useState<'followers' | 'following' | null>(null);
  const [showAddToTeam, setShowAddToTeam] = useState(false);
  const [teamsRefreshKey, setTeamsRefreshKey] = useState(0);
  const [relVersion, setRelVersion] = useState(0);
  const [sidebarSection, setSidebarSection] = useState<'foryou' | 'teams' | 'people'>('foryou');
  const [initialTeamId, setInitialTeamId] = useState<string | null>(null);
  const [showGlobalCreateTeam, setShowGlobalCreateTeam] = useState(false);
  const [userOrgs, setUserOrgs] = useState<any[]>([]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const sec = sp.get('section');
      if (sec === 'teams' || sec === 'people' || sec === 'foryou') {
        setSidebarSection(sec as any);
      }
      const tid = sp.get('teamId');
      if (tid) setInitialTeamId(tid);
    }
  }, []);

  useEffect(() => {
    async function loadOrgs() {
      try {
        const res = await fetch('/api/v1/organizations');
        const json = await res.json();
        if (res.ok && json.data?.length > 0) setUserOrgs(json.data);
      } catch {
        // orgs fallback
      }
    }
    loadOrgs();
  }, []);

  function handleSectionChange(sec: 'foryou' | 'teams' | 'people') {
    setSidebarSection(sec);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (sec === 'foryou') {
        url.searchParams.delete('section');
        url.searchParams.delete('teamId');
      } else {
        url.searchParams.set('section', sec);
        url.searchParams.delete('teamId');
      }
      window.history.pushState(null, '', url.toString());
    }
  }

  async function refreshRelationship(targetUsername: string) {
    try {
      const fr = await fetch(`/api/v1/users/${encodeURIComponent(targetUsername)}/follow-status`);
      const fj = await fr.json();
      if (fr.ok) setFollowRel({ isFollowing: fj.data.isFollowing, status: fj.data.status });
      else setFollowRel({ isFollowing: false, status: null });
    } catch {
      // relationship state is progressive enhancement
    }
    setRelVersion((v) => v + 1);
  }

  function openSettings(section: string) {
    setSettingsSection(section);
  }

  async function refreshSocialLinks(targetUsername: string) {
    try {
      const res = await fetch(`/api/v1/users/${encodeURIComponent(targetUsername)}/social-links`);
      const json = await res.json();
      if (res.ok) setSocialLinks(json.data || []);
    } catch {
      // links are progressive enhancement
    }
  }

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        const json = await cachedGet(`/api/v1/users/${encodeURIComponent(username)}`);
        setStatus(200);
        setProfile(json.data);
        const uname = json.data?.username || username;
        refreshSocialLinks(uname);
        if (!json.data?.isSelf) {
          try {
            const fj = await cachedGet(
              `/api/v1/users/${encodeURIComponent(uname)}/follow-status`,
              15 * 1000
            );
            setFollowRel({ isFollowing: fj.data.isFollowing, status: fj.data.status });
          } catch {
            // follow state is progressive enhancement
          }
        } else {
          setFollowRel(null);
        }
      } catch (err: any) {
        setStatus(err.status || 0);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [username]);

  useEffect(() => {
    // Old username links keep resolving (§43) — canonicalize the URL.
    if (profile?.username && username.toLowerCase() !== 'me' &&
      username.toLowerCase().replace(/^@/, '') !== profile.username.toLowerCase()) {
      window.history.replaceState(null, '', `/u/${profile.username}`);
    }
  }, [profile, username]);

  const isSelf = Boolean(profile?.isSelf);
  const displayName = profile?.name || 'User';
  const handle = profile?.username ? `@${profile.username}` : '@user';
  const roleLabel = profile?.jobTitle || profile?.headline || 'Member';
  const initials = displayName
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-screen bg-[#F8FAFC] text-slate-900 font-sans antialiased overflow-hidden">
      {/* Sidebar (Only For you, Teams, People - matching reference design) */}
      <aside className="w-56 flex-shrink-0 bg-white border-r border-[#EDF1F7] hidden md:flex flex-col justify-between select-none">
        <div className="flex flex-col h-full">
          <div className="px-4 py-3.5 border-b border-[#EDF1F7] flex items-center justify-between">
            <Link href="/workspace" className="flex items-center gap-2">
              <Logo size="sm" theme="light" showTagline={false} />
            </Link>
          </div>
          <nav className="p-2 space-y-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => handleSectionChange('foryou')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition ${
                sidebarSection === 'foryou'
                  ? 'bg-[#EBF3FF] text-[#2563EB] font-medium border-l-4 border-[#2563EB]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <UserCircle2 className="w-4 h-4" />
              <span>For you</span>
            </button>

            <button
              type="button"
              onClick={() => handleSectionChange('teams')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition ${
                sidebarSection === 'teams'
                  ? 'bg-[#EBF3FF] text-[#2563EB] font-medium border-l-4 border-[#2563EB]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Teams</span>
            </button>

            <button
              type="button"
              onClick={() => handleSectionChange('people')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition ${
                sidebarSection === 'people'
                  ? 'bg-[#EBF3FF] text-[#2563EB] font-medium border-l-4 border-[#2563EB]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <UserIcon className="w-4 h-4" />
              <span>People</span>
            </button>
          </nav>
        </div>
      </aside>

      {/* Main Layout */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top Header matching reference screenshots */}
        <header className="h-14 border-b border-[#EDF1F7] px-4 sm:px-6 flex items-center justify-between flex-shrink-0 bg-white">
          {/* Left Controls */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition"
              title="Toggle sidebar"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition"
              title="App switcher"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              {sidebarSection === 'teams' ? (
                <>
                  <div className="w-5 h-5 rounded bg-blue-600 text-white flex items-center justify-center">
                    <Users className="w-3 h-3" />
                  </div>
                  <span className="text-sm font-bold text-slate-900">Teams</span>
                </>
              ) : sidebarSection === 'people' ? (
                <>
                  <div className="w-5 h-5 rounded bg-indigo-600 text-white flex items-center justify-center">
                    <UserIcon className="w-3 h-3" />
                  </div>
                  <span className="text-sm font-bold text-slate-900">People</span>
                </>
              ) : (
                <>
                  <div className="w-5 h-5 rounded bg-blue-600 text-white flex items-center justify-center">
                    <UserCircle2 className="w-3 h-3" />
                  </div>
                  <span className="text-sm font-bold text-slate-900">For you</span>
                </>
              )}
            </div>
          </div>

          {/* Search Input in Center */}
          <div className="hidden md:flex items-center flex-1 max-w-md mx-6">
            <div className="relative w-full">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search"
                className="w-full bg-[#F8FAFC] border border-slate-200 rounded-lg pl-9 pr-8 py-1.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-medium">⌘K</span>
            </div>
          </div>

          {/* Right Actions: + Create, Notification, Help, Settings, AccountSwitcher */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                if (userOrgs.length > 0) setShowGlobalCreateTeam(true);
                else handleSectionChange('teams');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
            </button>

            <NotificationCenter />

            <button
              type="button"
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
              title="Help"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => openSettings('general')}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
              title="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Profile Avatar & Account Switcher in Top Right */}
            <div className="pl-1 border-l border-slate-200">
              <AccountSwitcher />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-[#F8FAFC]">
          {sidebarSection === 'teams' ? (
            <ProfileTeamsView initialTeamId={initialTeamId} />
          ) : sidebarSection === 'people' ? (
            <ProfilePeopleView />
          ) : (
            <div className="px-4 sm:px-6 py-6">
          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
                <span className="text-xs font-medium text-slate-500">Loading profile…</span>
              </div>
            </div>
          ) : error || !profile ? (
            <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <h2 className="text-sm font-bold">{status === 404 ? 'Profile not found' : status === 403 ? 'This profile is private' : 'Could not load profile'}</h2>
              <p className="text-xs text-slate-500">{error}</p>
              <Link href="/workspace" className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white rounded-xl text-xs font-semibold">
                <Home className="w-4 h-4" /> Back to workspace
              </Link>
            </div>
          ) : (
            <div className="max-w-[1200px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Center column */}
              <div className="xl:col-span-8 space-y-4">
                {/* Header card */}
                <div className="bg-white border border-[#EDF1F7] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                  <div className="h-36 sm:h-44 relative bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-400">
                    {profile.coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={profile.coverImageUrl} alt="Cover" className="absolute inset-0 w-full h-full object-cover" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src="/brand/default-profile-banner.png" alt="Cover" className="absolute inset-0 w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="px-5 pb-5">
                    <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-10 sm:-mt-12">
                      <KlyroAvatar user={profile} size="xl" showStatus={!isSelf} className="ring-4 ring-white rounded-full" />
                      <div className="flex-1 min-w-0 pt-1">
                        <div className="flex items-center gap-1.5">
                          <h1 className="text-lg font-bold tracking-tight truncate">{displayName}</h1>
                          {profile.isVerified && <BadgeCheck className="w-4 h-4 text-[#2563EB]" />}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="text-xs text-slate-500">{handle}</span>
                          {isSelf ? (
                            roleLabel && <span className="text-[10px] font-semibold bg-blue-50 text-[#2563EB] border border-blue-100 rounded-full px-2 py-0.5">{roleLabel}</span>
                          ) : (
                            <>
                              <span className={`text-[10px] font-semibold rounded-full px-2 py-0.5 border ${profile.onlineStatus === 'online' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                                {profile.onlineStatus === 'online' ? '● Online' : profile.onlineStatus === 'away' ? '● Away' : '● Offline'}
                              </span>
                              {roleLabel && <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 rounded-full px-2 py-0.5">{roleLabel}</span>}
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {isSelf ? (
                          <>
                            <button type="button" onClick={() => openSettings('profile')} className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-semibold hover:border-[#2563EB]/50 transition">
                              <Pencil className="w-3.5 h-3.5" /> Edit Profile
                            </button>
                            <ProfileMenu username={profile.username} displayName={displayName} />
                          </>
                        ) : (
                          <>
                            <MessageButton key={`msg-${relVersion}`} username={profile.username} displayName={displayName} variant="primary" refreshKey={relVersion} />
                            {followRel && (
                              <FollowButton
                                key={`follow-${followRel.status || 'none'}-${relVersion}`}
                                username={profile.username}
                                initial={followRel}
                                onChange={(next, delta) => {
                                  setFollowRel(next);
                                  setProfile((prev: any) => prev ? {
                                    ...prev,
                                    counters: {
                                      ...prev.counters,
                                      followers: Math.max(0, (prev.counters?.followers || 0) + delta.followers),
                                    },
                                  } : prev);
                                }}
                              />
                            )}
                            <ProfileMenu username={profile.username} displayName={displayName} onChanged={() => refreshRelationship(profile.username)} />
                          </>
                        )}
                      </div>
                    </div>
                    {profile.bio && <p className="text-xs text-slate-600 leading-relaxed mt-3 max-w-2xl">{profile.bio}</p>}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-[11px] text-slate-500">
                      {profile.location && <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{profile.location}</span>}
                      {profile.timezone && <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{profile.timezone}</span>}
                      {profile.memberSince && <span className="inline-flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" />Joined {new Date(profile.memberSince).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>}
                      {profile.company && <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" />{profile.company}</span>}
                    </div>
                    <div className="flex items-center gap-4 mt-2.5 text-xs">
                      <button type="button" onClick={() => setFollowListTab('followers')} className="hover:text-[#2563EB] transition">
                        <span className="font-bold">{profile.counters?.followers ?? 0}</span>{' '}
                        <span className="text-slate-500">Followers</span>
                      </button>
                      <button type="button" onClick={() => setFollowListTab('following')} className="hover:text-[#2563EB] transition">
                        <span className="font-bold">{profile.counters?.following ?? 0}</span>{' '}
                        <span className="text-slate-500">Following</span>
                      </button>
                    </div>
                    <SocialIconRow links={socialLinks} />
                  </div>
                  {/* Tabs */}
                  <div className="px-5 border-t border-slate-100 flex items-center gap-5 text-xs font-semibold overflow-x-auto">
                    {TABS.map((t) => (
                      <button key={t} type="button" onClick={() => setActiveTab(t)} className={`py-3 border-b-2 transition whitespace-nowrap ${activeTab === t ? 'border-[#2563EB] text-[#2563EB]' : 'border-transparent text-slate-400 hover:text-slate-700'}`}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {activeTab === 'Overview' ? (
                  <>
                    <ProfileStats username={profile.username} isSelf={isSelf} onNavigate={(t) => setActiveTab(t)} />

                    {isSelf ? (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <RecentProjects username={profile.username} isSelf onViewAll={() => setActiveTab('Projects')} />
                        <RecentActivity username={profile.username} isSelfViewer displayName={displayName} onViewAll={() => setActiveTab('Activity')} />
                        <div className="lg:col-span-2">
                          <TeamsSection
                            key={`self-teams-${teamsRefreshKey}`}
                            username={profile.username}
                            displayName={displayName}
                            isSelf
                            viewerUsername={user?.username}
                          />
                        </div>
                        <div className="lg:col-span-2">
                          <SkillsSection username={profile.username} isSelf />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                          <h3 className="text-xs font-bold mb-2">About</h3>
                          <p className="text-xs text-slate-600 leading-relaxed">{profile.bio || 'No bio added yet.'}</p>
                        </div>
                        <SkillsSection username={profile.username} displayName={displayName} isSelf={false} />
                        <TeamsSection
                          key={`other-teams-${teamsRefreshKey}`}
                          username={profile.username}
                          displayName={displayName}
                          isSelf={false}
                          viewerUsername={user?.username}
                        />
                        <OtherAchievements username={profile.username} />
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          <RecentProjects username={profile.username} isSelf={false} onViewAll={() => setActiveTab('Projects')} />
                          <RecentActivity username={profile.username} isSelfViewer={false} displayName={displayName} onViewAll={() => setActiveTab('Activity')} />
                        </div>
                      </div>
                    )}
                  </>
                ) : activeTab === 'Projects' ? (
                  <ProjectsPanel username={profile.username} isSelf={isSelf} />
                ) : activeTab === 'Roadmaps' ? (
                  <RoadmapsPanel username={profile.username} />
                ) : activeTab === 'Tasks' ? (
                  <TasksPanel username={profile.username} />
                ) : activeTab === 'Teams' ? (
                  <TeamsSection
                    key={`tab-teams-${teamsRefreshKey}`}
                    username={profile.username}
                    displayName={displayName}
                    isSelf={isSelf}
                    viewerUsername={user?.username}
                  />
                ) : (
                  <ActivityPanel username={profile.username} isSelfViewer={isSelf} />
                )}
              </div>

              {/* Right rail */}
              <div className="xl:col-span-4 space-y-4">
                {isSelf ? (
                  <>
                    <FollowRequestsCard
                      onAccepted={() => setProfile((prev: any) => prev ? {
                        ...prev,
                        counters: { ...prev.counters, followers: (prev.counters?.followers || 0) + 1 },
                      } : prev)}
                    />
                    <TeamInvitationsCard onChanged={() => setTeamsRefreshKey((k) => k + 1)} />
                    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                      <h3 className="text-xs font-bold mb-3">Profile Settings</h3>
                      <div className="space-y-1 text-xs font-medium">
                        {[
                          { icon: Pencil, label: 'Edit Profile', section: 'profile' },
                          { icon: ShieldCheck, label: 'Change Password', section: 'security' },
                          { icon: BellRing, label: 'Notifications', section: 'notifications' },
                          { icon: Settings, label: 'Privacy', section: 'privacy' },
                        ].map((r) => (
                          <button key={r.label} type="button" onClick={() => openSettings(r.section)} className="w-full flex items-center justify-between px-2 py-2 rounded-xl hover:bg-slate-50 transition text-left">
                            <span className="inline-flex items-center gap-2"><r.icon className="w-3.5 h-3.5 text-slate-400" />{r.label}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                      <h3 className="text-xs font-bold mb-3">Personal Information</h3>
                      <dl className="space-y-2.5 text-xs">
                        <div className="flex justify-between gap-3"><dt className="text-slate-400">Full Name</dt><dd className="font-semibold text-right">{displayName}</dd></div>
                        <div className="flex justify-between gap-3"><dt className="text-slate-400">Email</dt><dd className="font-semibold text-right truncate">{profile.email || '—'}</dd></div>
                        <div className="flex justify-between gap-3"><dt className="text-slate-400">Timezone</dt><dd className="font-semibold text-right">{profile.timezone || '—'}</dd></div>
                        <div className="flex justify-between gap-3"><dt className="text-slate-400">Location</dt><dd className="font-semibold text-right">{profile.location || '—'}</dd></div>
                      </dl>
                    </div>
                    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                      <h3 className="text-xs font-bold mb-3">Social Links</h3>
                      <SocialLinksManager onChanged={() => profile?.username && refreshSocialLinks(profile.username)} />
                    </div>
                    <ConnectedAccountsCard />
                    <ActivityPrivacyCard
                      key={`actpriv-${profile.username}-${profile.activityVisibility || 'workspace'}`}
                      initial={profile.activityVisibility || 'workspace'}
                      onChanged={(v) => setProfile((prev: any) => (prev ? { ...prev, activityVisibility: v } : prev))}
                    />
                    <AchievementsCard username={profile.username} />
                    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                      <h3 className="text-xs font-bold">Member Since</h3>
                      <p className="text-xs font-semibold mt-1.5">{formatDate(profile.memberSince)}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{memberDuration(profile.memberSince)}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-4 space-y-2">
                      <button type="button" onClick={() => setShowAddToTeam(true)} className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-bold transition inline-flex items-center justify-center gap-1.5"><Users className="w-4 h-4" /> Add to Team</button>
                      <MessageButton key={`msg-rail-${relVersion}`} username={profile.username} displayName={displayName} variant="secondary" refreshKey={relVersion} />
                    </div>
                    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                      <h3 className="text-xs font-bold mb-3">Contact Information</h3>
                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center gap-2 text-slate-500"><Globe className="w-3.5 h-3.5" />{profile.website || 'No website'}</div>
                        <div className="flex items-center gap-2 text-slate-500"><Clock className="w-3.5 h-3.5" />{profile.timezone || 'No timezone'}</div>
                        <div className="flex items-center gap-2 text-slate-500"><MapPin className="w-3.5 h-3.5" />{profile.location || 'No location'}</div>
                      </div>
                      {socialLinks.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-100">
                          <SocialIconRow links={socialLinks} />
                        </div>
                      )}
                    </div>
                    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                      <h3 className="text-xs font-bold">Member Since</h3>
                      <p className="text-xs font-semibold mt-1.5">{formatDate(profile.memberSince)}</p>
                    </div>
                    <SharedRoadmapsCard username={profile.username} onViewAll={() => setActiveTab('Roadmaps')} />
                    <SharedProjectsCard username={profile.username} onViewAll={() => setActiveTab('Projects')} />
                  </>
                )}
              </div>
            </div>
          )}
            </div>
          )}
        </main>
      </div>

      {showGlobalCreateTeam && userOrgs[0] && (
        <CreateOrgTeamDialog
          organizationId={userOrgs[0].id || userOrgs[0]._id}
          onClose={() => setShowGlobalCreateTeam(false)}
          onCreated={() => {
            setShowGlobalCreateTeam(false);
            handleSectionChange('teams');
          }}
        />
      )}

      {settingsSection && profile && (
        <ProfileSettingsModal
          profile={profile}
          initialSection={settingsSection}
          onClose={() => setSettingsSection(null)}
          onProfileChange={(p) => {
            setProfile((prev: any) => ({ ...prev, ...p }));
            invalidateCached(`/api/v1/users/${encodeURIComponent(username)}`);
          }}
        />
      )}
      {followListTab && profile && (
        <FollowListModal
          username={profile.username}
          displayName={displayName}
          tab={followListTab}
          viewerUsername={user?.username}
          onClose={() => setFollowListTab(null)}
        />
      )}
      {showAddToTeam && profile && !isSelf && (
        <AddToTeamModal
          username={profile.username}
          displayName={displayName}
          onClose={() => setShowAddToTeam(false)}
          onSent={() => setTeamsRefreshKey((k) => k + 1)}
        />
      )}
    </div>
  );
}

function EmptyState({ title, hint, compact }: { title: string; hint: string; compact?: boolean }) {
  return (
    <div className={`text-center ${compact ? 'py-3' : 'py-8'} px-4`}>
      <div className={`mx-auto ${compact ? 'w-8 h-8' : 'w-10 h-10'} rounded-2xl bg-slate-100 flex items-center justify-center`}>
        <Phone className="w-4 h-4 text-slate-300 hidden" />
        <span className="text-slate-300 text-lg leading-none">·</span>
      </div>
      <p className="text-xs font-bold mt-2">{title}</p>
      <p className="text-[11px] text-slate-400 mt-0.5 max-w-[240px] mx-auto">{hint}</p>
    </div>
  );
}
