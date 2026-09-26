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
  Bell,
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
  Mail,
  Phone,
  Globe,
  Folder,
  Rocket,
  Map as MapIcon,
  CircleCheck,
  ArrowRight,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Logo } from '@/components/Logo';
import { KlyroAvatar } from './KlyroAvatar';
import { EditProfileModal } from './EditProfileModal';
import { SocialIconRow, SocialLinksManager } from './SocialLinks';
import { FollowButton } from './FollowButton';
import { FollowListModal } from './FollowListModal';
import { FollowRequestsCard } from './FollowRequestsCard';
import { ConnectedAccountsCard } from './ConnectedAccountsCard';
import { ProfileMenu } from './ProfileMenu';
import { AddToTeamModal } from './AddToTeamModal';
import { TeamsSection } from './TeamsSection';
import { TeamInvitationsCard } from './TeamInvitationsCard';

const TABS = ['Overview', 'Projects', 'Roadmaps', 'Tasks', 'Activity'];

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
  const [showEdit, setShowEdit] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [socialLinks, setSocialLinks] = useState<any[]>([]);
  const [followRel, setFollowRel] = useState<{ isFollowing: boolean; status: string | null } | null>(null);
  const [followListTab, setFollowListTab] = useState<'followers' | 'following' | null>(null);
  const [showAddToTeam, setShowAddToTeam] = useState(false);
  const [teamsRefreshKey, setTeamsRefreshKey] = useState(0);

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
        const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}`);
        setStatus(res.status);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load profile');
        setProfile(json.data);
        const uname = json.data?.username || username;
        refreshSocialLinks(uname);
        if (!json.data?.isSelf) {
          try {
            const fr = await fetch(`/api/v1/users/${encodeURIComponent(uname)}/follow-status`);
            const fj = await fr.json();
            if (fr.ok) setFollowRel({ isFollowing: fj.data.isFollowing, status: fj.data.status });
          } catch {
            // follow state is progressive enhancement
          }
        } else {
          setFollowRel(null);
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [username]);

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
      {/* Sidebar (mirrors workspace nav) */}
      <aside className="w-60 flex-shrink-0 bg-[#0B1526] text-slate-300 hidden md:flex flex-col justify-between select-none">
        <div className="flex flex-col h-full overflow-y-auto">
          <div className="px-5 py-4 flex items-center">
            <Link href="/workspace" className="flex items-center gap-2">
              <Logo size="sm" theme="dark" showTagline={false} />
            </Link>
          </div>
          <nav className="p-3 space-y-5 text-[13px]">
            <div className="space-y-1">
              {[
                { name: 'Home', icon: Home, href: '/workspace' },
                { name: 'Projects', icon: FolderKanban, href: '/workspace' },
                { name: 'Roadmaps', icon: GitBranch, href: '/workspace' },
                { name: 'Tasks', icon: CheckSquare, href: '/workspace' },
                { name: 'Calendar', icon: Calendar, href: '/workspace' },
              ].map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg font-medium text-slate-300 hover:text-white hover:bg-white/5 transition"
                >
                  <item.icon className="w-4 h-4 text-slate-400" />
                  <span>{item.name}</span>
                </Link>
              ))}
            </div>
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">Collaborate</div>
              {[
                { name: 'Team', icon: Users },
                { name: 'Chat', icon: MessageSquare },
                { name: 'Files', icon: HardDrive },
              ].map((item) => (
                <span key={item.name} className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg font-medium text-slate-400 cursor-not-allowed" title="Coming in a later profile step">
                  <item.icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </span>
              ))}
            </div>
          </nav>
        </div>
        <div className="p-3 border-t border-white/10 relative">
          <button type="button" onClick={() => setUserMenuOpen(!userMenuOpen)} className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white/5 transition text-left">
            <KlyroAvatar user={{ name: user?.name, avatarUrl: user?.avatarUrl }} size="sm" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user?.name || 'User'}</div>
              <div className="text-[11px] text-slate-400 truncate">{user?.email || ''}</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          </button>
          {userMenuOpen && (
            <div className="absolute bottom-16 left-3 right-3 bg-white text-slate-700 border border-slate-200 rounded-2xl shadow-xl p-2 z-50 space-y-1">
              <Link href="/u/me" className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium hover:bg-slate-50 rounded-xl">
                <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                <span>My Profile</span>
              </Link>
              <button type="button" onClick={() => logout()} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-xl">
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <header className="h-16 border-b border-[#EDF1F7] px-6 hidden sm:flex items-center justify-between flex-shrink-0 bg-white">
          <div className="relative w-96">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input disabled placeholder="Search anything… (⌘K)" className="w-full bg-[#F1F5F9] rounded-xl pl-10 pr-4 py-2 text-xs text-slate-500 cursor-not-allowed" />
          </div>
          <div className="flex items-center gap-2">
            <span className="p-2 text-slate-300" title="Coming later"><Bell className="w-5 h-5" /></span>
            <span className="p-2 text-slate-300" title="Coming later"><HelpCircle className="w-5 h-5" /></span>
            <Link href="/u/me" className="pl-3 border-l border-slate-100">
              <KlyroAvatar user={{ name: user?.name, avatarUrl: user?.avatarUrl }} size="sm" />
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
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
                      <div className="absolute inset-0 opacity-40 bg-[radial-gradient(ellipse_at_top,white_0%,transparent_60%)]" />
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
                            <button type="button" onClick={() => setShowEdit(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-semibold hover:border-[#2563EB]/50 transition">
                              <Pencil className="w-3.5 h-3.5" /> Edit Profile
                            </button>
                            <ProfileMenu username={profile.username} displayName={displayName} />
                          </>
                        ) : (
                          <>
                            <button type="button" disabled title="Messaging arrives in a later step" className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2563EB] text-white rounded-xl text-xs font-semibold opacity-90 cursor-not-allowed">
                              <MessageSquare className="w-3.5 h-3.5" /> Message
                            </button>
                            {followRel && (
                              <FollowButton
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
                            <ProfileMenu username={profile.username} displayName={displayName} />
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
                    {/* Stats — fresh zeros until activity exists */}
                    <div className={`grid gap-3 ${isSelf ? 'grid-cols-2 lg:grid-cols-4' : 'bg-white border border-[#EDF1F7] rounded-2xl p-4 grid-cols-2 sm:grid-cols-4'}`}>
                      {isSelf ? (
                        [
                          { icon: Folder, label: 'Total Projects', value: profile.counters?.publicProjects ?? 0 },
                          { icon: Rocket, label: 'Active Projects', value: 0 },
                          { icon: MapIcon, label: 'Roadmaps Created', value: 0 },
                          { icon: CircleCheck, label: 'Tasks Completed', value: 0 },
                        ].map((s) => (
                          <div key={s.label} className="bg-white border border-[#EDF1F7] rounded-2xl p-4">
                            <s.icon className="w-4 h-4 text-[#2563EB]" />
                            <div className="text-xl font-bold mt-2">{s.value}</div>
                            <div className="text-[11px] text-slate-500">{s.label}</div>
                          </div>
                        ))
                      ) : (
                        [
                          { icon: Folder, label: 'Projects', value: 0 },
                          { icon: CircleCheck, label: 'Tasks', value: 0 },
                          { icon: MapIcon, label: 'Roadmaps', value: 0 },
                          { icon: BadgeCheck, label: 'Milestones', value: 0 },
                        ].map((s) => (
                          <div key={s.label} className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center"><s.icon className="w-4 h-4 text-[#2563EB]" /></span>
                            <span><span className="block text-sm font-bold leading-tight">{s.value}</span><span className="block text-[11px] text-slate-500">{s.label}</span></span>
                          </div>
                        ))
                      )}
                    </div>

                    {isSelf ? (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-xs font-bold">Recent Projects</h3>
                            <span className="text-[11px] font-semibold text-slate-300 cursor-not-allowed">View all →</span>
                          </div>
                          <EmptyState title="No projects yet" hint="Projects you create or join will appear here." />
                        </div>
                        <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-xs font-bold">Recent Activity</h3>
                            <span className="text-[11px] font-semibold text-slate-300 cursor-not-allowed">View all →</span>
                          </div>
                          <EmptyState title="No activity yet" hint="Task completions, roadmap updates and comments will show up here." />
                        </div>
                        <div className="lg:col-span-2">
                          <TeamsSection
                            key={`self-teams-${teamsRefreshKey}`}
                            username={profile.username}
                            displayName={displayName}
                            isSelf
                            viewerUsername={user?.username}
                          />
                        </div>
                        <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5 lg:col-span-2">
                          <h3 className="text-xs font-bold mb-3">Skills & Expertise</h3>
                          {profile.skills?.length ? (
                            <div className="flex flex-wrap gap-2">{profile.skills.map((s: string) => <span key={s} className="text-[11px] font-semibold bg-blue-50 text-[#2563EB] rounded-full px-2.5 py-1">{s}</span>)}</div>
                          ) : (
                            <EmptyState title="No skills added" hint="Use Edit Profile to add skills. Endorsements arrive in a later step." compact />
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                          <h3 className="text-xs font-bold mb-2">About</h3>
                          <p className="text-xs text-slate-600 leading-relaxed">{profile.bio || 'No bio added yet.'}</p>
                        </div>
                        <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                          <h3 className="text-xs font-bold mb-3">Skills</h3>
                          {profile.skills?.length ? (
                            <div className="flex flex-wrap gap-2">{profile.skills.map((s: string) => <span key={s} className="text-[11px] font-semibold bg-slate-100 text-slate-600 rounded-full px-2.5 py-1">{s}</span>)}</div>
                          ) : (
                            <EmptyState title="No skills listed" hint="Skills will appear here once added." compact />
                          )}
                        </div>
                        <TeamsSection
                          key={`other-teams-${teamsRefreshKey}`}
                          username={profile.username}
                          displayName={displayName}
                          isSelf={false}
                          viewerUsername={user?.username}
                        />
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                            <h3 className="text-xs font-bold mb-3">Recent Projects</h3>
                            <EmptyState title="No visible projects" hint="Shared or public projects will appear here." />
                          </div>
                          <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                            <h3 className="text-xs font-bold mb-3">Recent Activity</h3>
                            <EmptyState title="No recent activity" hint="Permitted activity will appear here." />
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="bg-white border border-[#EDF1F7] rounded-2xl p-10 text-center space-y-2">
                    <h3 className="text-sm font-bold">{activeTab}</h3>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      {activeTab} on profiles is wired to live project data in an upcoming step (spec §§22–29, §54–55). Nothing is seeded — items appear here once activity exists.
                    </p>
                  </div>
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
                        <button type="button" onClick={() => setShowEdit(true)} className="w-full flex items-center justify-between px-2 py-2 rounded-xl hover:bg-slate-50"><span className="inline-flex items-center gap-2"><Pencil className="w-3.5 h-3.5 text-slate-400" />Edit Profile</span><ArrowRight className="w-3.5 h-3.5 text-slate-300" /></button>
                        {[
                          { icon: ShieldCheck, label: 'Change Password' },
                          { icon: BellRing, label: 'Notifications' },
                          { icon: Settings, label: 'Privacy' },
                        ].map((r) => (
                          <span key={r.label} title="Arrives in a later step" className="w-full flex items-center justify-between px-2 py-2 rounded-xl text-slate-400 cursor-not-allowed"><span className="inline-flex items-center gap-2"><r.icon className="w-3.5 h-3.5" />{r.label}</span><ArrowRight className="w-3.5 h-3.5 text-slate-200" /></span>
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
                    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                      <h3 className="text-xs font-bold">Member Since</h3>
                      <p className="text-xs font-semibold mt-1.5">{formatDate(profile.memberSince)}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{memberDuration(profile.memberSince)}</p>
                    </div>
                    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                      <h3 className="text-xs font-bold mb-2">Achievements</h3>
                      <EmptyState title="No achievements yet" hint="Earned from real activity in a later step." compact />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-4 space-y-2">
                      <button type="button" onClick={() => setShowAddToTeam(true)} className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-bold transition inline-flex items-center justify-center gap-1.5"><Users className="w-4 h-4" /> Add to Team</button>
                      <button type="button" disabled title="Messaging arrives in a later step" className="w-full py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-400 cursor-not-allowed inline-flex items-center justify-center gap-1.5"><Mail className="w-4 h-4" /> Send Message</button>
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
                    {[
                      'Shared Roadmaps',
                      'Shared Projects',
                    ].map((t) => (
                      <div key={t} className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
                        <h3 className="text-xs font-bold mb-2">{t}</h3>
                        <EmptyState title="Nothing shared yet" hint="Shared work appears here once it exists." compact />
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {showEdit && profile && (
        <EditProfileModal profile={profile} onClose={() => setShowEdit(false)} onSaved={(p) => setProfile((prev: any) => ({ ...prev, ...p }))} />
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
