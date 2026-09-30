'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Search,
  Star,
  BadgeCheck,
  User,
  Plus,
  LayoutGrid,
  List,
  MoreHorizontal,
  ArrowLeft,
  Code,
  Layers,
  Sparkles,
  Info,
  Check,
  X,
  ChevronDown,
  Loader2,
  Clock,
  Send,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { CreateOrgTeamDialog } from '@/components/teams/CreateOrgTeamDialog';

// Avatar background colors based on initials
const INITIAL_COLORS: Record<string, string> = {
  MF: 'bg-[#F97316]',
  SA: 'bg-[#EA580C]',
  HK: 'bg-[#F97316]',
  AN: 'bg-[#10B981]',
  TA: 'bg-[#4F46E5]',
  GI: 'bg-[#EF4444]',
  MN: 'bg-[#2563EB]',
};

function getInitialsColor(initials: string) {
  return INITIAL_COLORS[initials] || 'bg-[#F97316]';
}

function getInitials(name: string) {
  if (!name) return '??';
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function ProfileTeamsView({
  initialTeamId,
  onSelectTeam,
}: {
  initialTeamId?: string | null;
  onSelectTeam?: (teamId: string | null) => void;
}) {
  const { user } = useAuth();
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(initialTeamId || null);

  // Filter & Search states
  const [tab, setTab] = useState<'all' | 'mine' | 'archived'>('all');
  const [search, setSearch] = useState('');
  const [teamTypeFilter, setTeamTypeFilter] = useState<string>('all');
  const [starredOnly, setStarredOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [memberOnly, setMemberOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Starred teams map
  const [starredMap, setStarredMap] = useState<Record<string, boolean>>({});

  // Organizations for team creation
  const [userOrgs, setUserOrgs] = useState<any[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);

  // Load organizations
  useEffect(() => {
    async function loadOrgs() {
      try {
        const res = await fetch('/api/v1/organizations');
        const json = await res.json();
        if (res.ok && json.data?.length > 0) {
          setUserOrgs(json.data);
          setSelectedOrgId(json.data[0].id || json.data[0]._id);
        }
      } catch {
        // orgs fallback
      }
    }
    loadOrgs();
  }, []);

  // Load teams
  const loadTeams = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/v1/teams');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Failed to load teams');
      const list = json.data?.data || json.data || [];
      setTeams(list);

      // Fetch star status for loaded teams
      const newStarredMap: Record<string, boolean> = {};
      await Promise.all(
        list.map(async (t: any) => {
          const tid = t.id || t._id;
          try {
            const sr = await fetch(`/api/v1/teams/${tid}/star`);
            const sj = await sr.json();
            if (sr.ok) newStarredMap[tid] = Boolean(sj.isStarred);
          } catch {
            // ignore star fetch error
          }
        })
      );
      setStarredMap(newStarredMap);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  // Toggle star
  async function toggleStar(teamId: string, e?: React.MouseEvent) {
    if (e) e.stopPropagation();
    const current = Boolean(starredMap[teamId]);
    setStarredMap((prev) => ({ ...prev, [teamId]: !current }));
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/star`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ starred: !current }),
      });
      const json = await res.json();
      if (res.ok) {
        setStarredMap((prev) => ({ ...prev, [teamId]: Boolean(json.isStarred) }));
      } else {
        setStarredMap((prev) => ({ ...prev, [teamId]: current }));
      }
    } catch {
      setStarredMap((prev) => ({ ...prev, [teamId]: current }));
    }
  }

  // Filtered teams
  const filteredTeams = useMemo(() => {
    let result = [...teams];

    // Tab filter
    if (tab === 'mine') {
      result = result.filter((t) => Boolean(t.myRole));
    } else if (tab === 'archived') {
      result = result.filter((t) => Boolean(t.deletedAt || t.archivedAt));
    }

    // Search query
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (t) =>
          t.name?.toLowerCase().includes(q) ||
          t.description?.toLowerCase().includes(q) ||
          t.previewMembers?.some((m: any) => m.name?.toLowerCase().includes(q))
      );
    }

    // Starred filter
    if (starredOnly) {
      result = result.filter((t) => Boolean(starredMap[t.id || t._id]));
    }

    // Member filter
    if (memberOnly) {
      result = result.filter((t) => Boolean(t.myRole));
    }

    // Verified filter
    if (verifiedOnly) {
      result = result.filter((t) => Boolean(t.isVerified || t.visibility === 'workspace'));
    }

    // Team type filter
    if (teamTypeFilter !== 'all') {
      result = result.filter(
        (t) => (t.teamType || t.icon || '').toLowerCase() === teamTypeFilter.toLowerCase()
      );
    }

    return result;
  }, [teams, tab, search, starredOnly, memberOnly, verifiedOnly, teamTypeFilter, starredMap]);

  function handleSelectTeam(teamId: string | null) {
    setSelectedTeamId(teamId);
    onSelectTeam?.(teamId);
  }

  // If a team is selected, show Detail View (Image 3)
  if (selectedTeamId) {
    return (
      <TeamDetailView
        teamId={selectedTeamId}
        onBack={() => handleSelectTeam(null)}
        isStarred={Boolean(starredMap[selectedTeamId])}
        onToggleStar={() => toggleStar(selectedTeamId)}
        onTeamUpdated={loadTeams}
      />
    );
  }

  // Directory View (Image 2)
  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Top Heading Row */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Teams</h1>
        <button
          type="button"
          onClick={() => setShowCreateDialog(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-800 text-xs sm:text-sm font-semibold rounded-lg shadow-sm hover:bg-slate-50 transition"
        >
          Create team
        </button>
      </div>

      {/* Tabs Row */}
      <div className="flex items-center gap-6 border-b border-slate-200 text-sm">
        <button
          type="button"
          onClick={() => setTab('all')}
          className={`pb-3 font-medium transition relative ${
            tab === 'all'
              ? 'text-[#2563EB] border-b-2 border-[#2563EB]'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          All teams
        </button>
        <button
          type="button"
          onClick={() => setTab('mine')}
          className={`pb-3 font-medium transition relative ${
            tab === 'mine'
              ? 'text-[#2563EB] border-b-2 border-[#2563EB]'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Your teams
        </button>
        <button
          type="button"
          onClick={() => setTab('archived')}
          className={`pb-3 font-medium transition relative ${
            tab === 'archived'
              ? 'text-[#2563EB] border-b-2 border-[#2563EB]'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Archived
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search teams"
          className="w-full bg-white border border-slate-300 rounded-lg pl-10 pr-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition"
        />
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Team Type filter */}
        <div className="relative inline-block">
          <select
            value={teamTypeFilter}
            onChange={(e) => setTeamTypeFilter(e.target.value)}
            className="appearance-none bg-white border border-slate-300 text-slate-700 text-xs font-medium pl-8 pr-7 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
          >
            <option value="all">Filter by Team type</option>
            <option value="code">Engineering</option>
            <option value="layers">Backend & Systems</option>
            <option value="users">Management</option>
            <option value="palette">Design</option>
          </select>
          <Users className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          <ChevronDown className="w-3 h-3 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>

        {/* Starred filter pill */}
        <button
          type="button"
          onClick={() => setStarredOnly(!starredOnly)}
          className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition ${
            starredOnly
              ? 'bg-amber-50 text-amber-700 border-amber-300'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${starredOnly ? 'fill-amber-400 text-amber-500' : 'text-slate-500'}`} />
          <span>Starred</span>
        </button>

        {/* Verified filter pill */}
        <button
          type="button"
          onClick={() => setVerifiedOnly(!verifiedOnly)}
          className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition ${
            verifiedOnly
              ? 'bg-blue-50 text-[#2563EB] border-blue-300'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
          }`}
        >
          <BadgeCheck className="w-3.5 h-3.5 text-slate-500" />
          <span>Verified</span>
        </button>

        {/* Team Member filter pill */}
        <button
          type="button"
          onClick={() => setMemberOnly(!memberOnly)}
          className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition ${
            memberOnly
              ? 'bg-blue-50 text-[#2563EB] border-blue-300'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
          }`}
        >
          <User className="w-3.5 h-3.5 text-slate-500" />
          <span>Team Member</span>
        </button>
      </div>

      {/* Subheader: Count & View Toggle */}
      <div className="flex items-center justify-between pt-2">
        <div className="text-sm font-semibold text-slate-900">
          {filteredTeams.length} {filteredTeams.length === 1 ? 'team' : 'teams'}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-lg border transition ${
              viewMode === 'grid'
                ? 'bg-blue-50 text-[#2563EB] border-blue-200'
                : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`p-1.5 rounded-lg border transition ${
              viewMode === 'list'
                ? 'bg-blue-50 text-[#2563EB] border-blue-200'
                : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 transition"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Team Cards Grid / List */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" />
        </div>
      ) : error ? (
        <div className="p-8 text-center text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-xl">
          {error}
        </div>
      ) : filteredTeams.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-white p-8">
          <Users className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800">No teams found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {search || starredOnly || memberOnly
              ? 'No teams match your active filters. Try clearing your search or filters.'
              : 'Create a team to organize projects, share tasks, and collaborate.'}
          </p>
          <button
            type="button"
            onClick={() => setShowCreateDialog(true)}
            className="mt-4 px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-lg hover:bg-blue-700 transition"
          >
            Create your first team
          </button>
        </div>
      ) : (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
              : 'space-y-3'
          }
        >
          {filteredTeams.map((team) => {
            const tid = team.id || team._id;
            const isStarred = Boolean(starredMap[tid]);
            const members = team.previewMembers || [];
            const memberCount = team.counters?.members ?? members.length ?? 0;

            // Pick card icon color
            let iconBg = 'bg-blue-600';
            if (team.name.toLowerCase().includes('back')) iconBg = 'bg-purple-600';
            else if (team.name.toLowerCase().includes('manage')) iconBg = 'bg-green-600';
            else if (team.color) iconBg = `bg-[${team.color}]`;

            return (
              <div
                key={tid}
                onClick={() => handleSelectTeam(tid)}
                className="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 hover:shadow-sm transition cursor-pointer flex flex-col justify-between h-36 relative group"
              >
                {/* Top Row: Icon + Avatar Stack */}
                <div className="flex items-start justify-between">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center text-white ${iconBg} shadow-sm`}
                  >
                    <Users className="w-5 h-5" />
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Member Avatars Stack */}
                    <div className="flex items-center -space-x-1.5 overflow-hidden">
                      {members.slice(0, 4).map((m: any, idx: number) => {
                        const inits = getInitials(m.name);
                        const initColor = getInitialsColor(inits);
                        return m.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={m.id || idx}
                            src={m.avatarUrl}
                            alt={m.name}
                            className="inline-block h-6 w-6 rounded-full ring-2 ring-white object-cover"
                          />
                        ) : (
                          <div
                            key={m.id || idx}
                            className={`inline-flex items-center justify-center h-6 w-6 rounded-full text-[10px] font-bold text-white ring-2 ring-white ${initColor}`}
                          >
                            {inits}
                          </div>
                        );
                      })}
                    </div>

                    {/* Star Button */}
                    <button
                      type="button"
                      onClick={(e) => toggleStar(tid, e)}
                      title={isStarred ? 'Unstar team' : 'Star team'}
                      className="p-1 text-slate-300 hover:text-amber-500 transition opacity-0 group-hover:opacity-100"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          isStarred ? 'fill-amber-400 text-amber-500 opacity-100' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Bottom Row: Team Name & Subtitle */}
                <div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug group-hover:text-[#2563EB] transition">
                    {team.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Team • {memberCount} {memberCount === 1 ? 'member' : 'members'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Team Dialog */}
      {showCreateDialog && selectedOrgId && (
        <CreateOrgTeamDialog
          organizationId={selectedOrgId}
          onClose={() => setShowCreateDialog(false)}
          onCreated={(newTeam) => {
            loadTeams();
            if (newTeam?.id) handleSelectTeam(newTeam.id);
          }}
        />
      )}
    </div>
  );
}

/**
 * Team Detail View (Image 3)
 */
function TeamDetailView({
  teamId,
  onBack,
  isStarred,
  onToggleStar,
  onTeamUpdated,
}: {
  teamId: string;
  onBack: () => void;
  isStarred: boolean;
  onToggleStar: () => void;
  onTeamUpdated: () => void;
}) {
  const { user } = useAuth();
  const [team, setTeam] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'About' | 'Activity'>('About');

  // Join request state
  const [userStatus, setUserStatus] = useState<{ isMember: boolean; isPending: boolean; role?: string } | null>(null);
  const [submittingJoin, setSubmittingJoin] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const loadTeamDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/teams/${teamId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Team not found');
      setTeam(json.data);

      // Fetch join request status & pending requests
      const jrRes = await fetch(`/api/v1/teams/${teamId}/join-requests`);
      const jrJson = await jrRes.json();
      if (jrRes.ok) {
        setUserStatus(jrJson.userStatus);
        setPendingRequests(jrJson.data || []);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    loadTeamDetail();
  }, [loadTeamDetail]);

  // Request to join
  async function handleRequestJoin() {
    setSubmittingJoin(true);
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/join-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Request to join this team' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Failed to submit join request');
      setUserStatus((prev) => ({ ...(prev || { isMember: false }), isPending: true }));
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmittingJoin(false);
    }
  }

  // Admin approves / rejects request
  async function handleReviewRequest(requestId: string, action: 'approve' | 'reject') {
    setReviewingId(requestId);
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/join-requests/${requestId}/${action}`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Failed to review request');
      await loadTeamDetail();
      onTeamUpdated();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setReviewingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center py-28">
        <Loader2 className="w-7 h-7 animate-spin text-[#2563EB]" />
      </div>
    );
  }

  if (error || !team) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 text-center space-y-4">
        <h2 className="text-base font-bold text-slate-800">Team not found</h2>
        <p className="text-xs text-slate-500">{error || 'This team could not be loaded.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white rounded-lg text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to teams
        </button>
      </div>
    );
  }

  const isMember = Boolean(userStatus?.isMember || team.myRole);
  const isPending = Boolean(userStatus?.isPending);
  const isAdmin = team.myRole === 'owner' || team.myRole === 'admin';
  const members = team.previewMembers || team.members || [];
  const memberCount = team.counters?.members ?? members.length;

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 py-4 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
        <button
          type="button"
          onClick={onBack}
          className="hover:text-slate-900 transition flex items-center gap-1"
        >
          Teams
        </button>
        <span>/</span>
        <span className="text-slate-800 font-semibold">{team.name}</span>
      </div>

      {/* Artistic Banner (Image 3) */}
      <div className="h-44 sm:h-52 w-full rounded-2xl relative overflow-hidden bg-gradient-to-r from-[#4A8BE8] via-[#5C9BF5] to-[#71ACFF] shadow-sm select-none">
        {/* Abstract geometric vector background matching Image 3 */}
        <svg
          className="absolute inset-0 w-full h-full opacity-60"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 1000 300"
          preserveAspectRatio="none"
        >
          <polygon points="0,0 450,0 350,300 0,300" fill="#3B82F6" opacity="0.4" />
          <polygon points="400,0 800,0 700,300 300,300" fill="#2563EB" opacity="0.3" />
          <polygon points="650,0 1000,0 1000,300 600,300" fill="#60A5FA" opacity="0.35" />
          {/* Starburst / Cross shapes from Image 3 */}
          <g stroke="#1D4ED8" strokeWidth="4" strokeLinecap="round" opacity="0.6">
            <line x1="480" y1="70" x2="480" y2="100" />
            <line x1="465" y1="85" x2="495" y2="85" />
            <line x1="470" y1="75" x2="490" y2="95" />
            <line x1="490" y1="75" x2="470" y2="95" />

            <line x1="840" y1="120" x2="840" y2="150" />
            <line x1="825" y1="135" x2="855" y2="135" />
            <line x1="830" y1="125" x2="850" y2="145" />
            <line x1="850" y1="125" x2="830" y2="145" />

            <line x1="280" y1="160" x2="280" y2="190" />
            <line x1="265" y1="175" x2="295" y2="175" />
          </g>
        </svg>
      </div>

      {/* Team Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 leading-tight">{team.name}</h1>
            <p className="text-xs text-slate-500 font-medium">Team</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {isMember ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-[#2563EB] border border-blue-200 text-xs font-semibold rounded-lg">
              <UserCheck className="w-3.5 h-3.5" />
              Member
            </span>
          ) : isPending ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold rounded-lg">
              <Clock className="w-3.5 h-3.5" />
              Request pending
            </span>
          ) : (
            <button
              type="button"
              onClick={handleRequestJoin}
              disabled={submittingJoin}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-300 text-slate-800 text-xs sm:text-sm font-semibold rounded-lg shadow-sm hover:bg-slate-50 transition"
            >
              {submittingJoin ? (
                <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
              ) : (
                'Request to join team'
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleStar}
            className="p-2 border border-slate-300 rounded-lg bg-white text-slate-500 hover:bg-slate-50 transition"
            title={isStarred ? 'Starred' : 'Star team'}
          >
            <Star
              className={`w-4 h-4 ${
                isStarred ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
              }`}
            />
          </button>
          <button
            type="button"
            className="p-2 border border-slate-300 rounded-lg bg-white text-slate-500 hover:bg-slate-50 transition"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-slate-200 text-sm">
        <button
          type="button"
          onClick={() => setTab('About')}
          className={`pb-2.5 font-medium transition ${
            tab === 'About'
              ? 'text-[#2563EB] border-b-2 border-[#2563EB]'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          About
        </button>
        <button
          type="button"
          onClick={() => setTab('Activity')}
          className={`pb-2.5 font-medium transition ${
            tab === 'Activity'
              ? 'text-[#2563EB] border-b-2 border-[#2563EB]'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Activity
        </button>
      </div>

      {/* Tab Content: About */}
      {tab === 'About' && (
        <div className="space-y-8">
          {/* Pending join requests for Admin / Owner */}
          {isAdmin && pendingRequests.length > 0 && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Pending Join Requests ({pendingRequests.length})
                </h3>
              </div>
              <div className="space-y-2">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between bg-white border border-amber-200 rounded-lg p-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-xs text-slate-700">
                        {getInitials(req.user?.name || req.username || 'User')}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          {req.user?.name || req.username || 'User'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {req.message || 'Wants to join this team'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={reviewingId === req.id}
                        onClick={() => handleReviewRequest(req.id, 'approve')}
                        className="px-3 py-1 bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold rounded-md transition"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={reviewingId === req.id}
                        onClick={() => handleReviewRequest(req.id, 'reject')}
                        className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-md transition"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* What we're doing */}
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-slate-900">What we&apos;re doing</h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl">
              {team.description ||
                'Builds and maintains Klyro’s user interface, components, and client-side applications.'}
            </p>
          </div>

          {/* Members Section (Image 3) */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">Members</h2>
              <span className="bg-slate-100 text-slate-600 text-xs px-2 py-0.5 rounded font-semibold">
                {memberCount}
              </span>
              <Info className="w-3.5 h-3.5 text-slate-400" />
            </div>

            {/* 2-Column Grid matching Image 3 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {members.map((m: any, idx: number) => {
                const inits = getInitials(m.name);
                const initBg = getInitialsColor(inits);
                const uname = m.username || m.id;

                return (
                  <Link
                    key={m.id || idx}
                    href={`/u/${encodeURIComponent(uname)}`}
                    className="flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 hover:shadow-sm transition"
                  >
                    {/* Left Square: Initial Box or Photo (Image 3) */}
                    {m.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={m.avatarUrl}
                        alt={m.name}
                        className="w-24 h-24 object-cover flex-shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-24 h-24 ${initBg} flex-shrink-0 flex items-center justify-center text-white text-2xl font-bold tracking-tight select-none`}
                      >
                        {inits}
                      </div>
                    )}

                    {/* Right Info */}
                    <div className="p-4 flex-1 min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate hover:text-[#2563EB] transition">
                        {m.name || 'Team Member'}
                      </div>
                      {m.jobTitle && (
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          {m.jobTitle}
                        </div>
                      )}
                      {m.role && (
                        <div className="text-[11px] text-slate-400 mt-1 capitalize">
                          {m.role}
                        </div>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tab Content: Activity */}
      {tab === 'Activity' && (
        <div className="space-y-4 py-4">
          <div className="text-xs text-slate-500">
            Recent activity and updates for {team.name}.
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5" />
              <div>
                <p className="text-xs text-slate-800">
                  <span className="font-semibold">Team created</span> under organization
                </p>
                <span className="text-[10px] text-slate-400">Recently</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
