'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Search,
  Briefcase,
  User as UserIcon,
  Network,
  MapPin,
  LayoutGrid,
  List,
  MoreHorizontal,
  Plus,
  Loader2,
  X,
  Mail,
  ChevronDown,
  Building,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

export function ProfilePeopleView() {
  const { user } = useAuth();
  const [people, setPeople] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [jobTitleFilter, setJobTitleFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Add people modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviteTeamId, setInviteTeamId] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteSuccess, setInviteSuccess] = useState('');

  // Load people & teams
  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [pRes, tRes] = await Promise.all([
        fetch('/api/v1/people'),
        fetch('/api/v1/teams'),
      ]);
      const pJson = await pRes.json();
      const tJson = await tRes.json();

      if (pRes.ok) {
        setPeople(pJson.data || []);
      } else {
        throw new Error(pJson.error || 'Failed to load people');
      }

      if (tRes.ok) {
        setTeams(tJson.data?.data || tJson.data || []);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // Filtered people
  const filteredPeople = useMemo(() => {
    let result = [...people];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          p.username?.toLowerCase().includes(q) ||
          p.jobTitle?.toLowerCase().includes(q) ||
          p.headline?.toLowerCase().includes(q)
      );
    }

    if (selectedTeamId) {
      result = result.filter(
        (p) =>
          p.teamIds?.includes(selectedTeamId) ||
          p.teams?.some((t: string) => t.toLowerCase() === selectedTeamId.toLowerCase())
      );
    }

    if (jobTitleFilter.trim()) {
      const q = jobTitleFilter.trim().toLowerCase();
      result = result.filter((p) => p.jobTitle?.toLowerCase().includes(q));
    }

    if (departmentFilter.trim()) {
      const q = departmentFilter.trim().toLowerCase();
      result = result.filter((p) => p.headline?.toLowerCase().includes(q));
    }

    if (locationFilter.trim()) {
      const q = locationFilter.trim().toLowerCase();
      result = result.filter((p) => p.location?.toLowerCase().includes(q));
    }

    return result;
  }, [people, search, selectedTeamId, jobTitleFilter, departmentFilter, locationFilter]);

  async function handleSendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    setInviteSuccess('');
    try {
      // Send invite
      const res = await fetch('/api/v1/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          role: inviteRole,
          teamId: inviteTeamId || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Failed to send invite');
      setInviteSuccess(`Invitation sent to ${inviteEmail}`);
      setInviteEmail('');
      setTimeout(() => setShowAddModal(false), 1500);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setInviting(false);
    }
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Top Heading Row (Image 1) */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">People</h1>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-800 text-xs sm:text-sm font-semibold rounded-lg shadow-sm hover:bg-slate-50 transition"
        >
          Add people
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search people"
          className="w-full bg-white border border-slate-300 rounded-lg pl-10 pr-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition"
        />
      </div>

      {/* Filter Pills (Image 1) */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Filter by Team */}
        <div className="relative inline-block">
          <select
            value={selectedTeamId}
            onChange={(e) => setSelectedTeamId(e.target.value)}
            className="appearance-none bg-white border border-slate-300 text-slate-700 text-xs font-medium pl-8 pr-7 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
          >
            <option value="">Filter by Team</option>
            {teams.map((t) => (
              <option key={t.id || t._id} value={t.id || t._id}>
                {t.name}
              </option>
            ))}
          </select>
          <Users className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          <ChevronDown className="w-3 h-3 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>

        {/* Job Title filter */}
        <div className="relative inline-block">
          <input
            type="text"
            value={jobTitleFilter}
            onChange={(e) => setJobTitleFilter(e.target.value)}
            placeholder="Job title"
            className="bg-white border border-slate-300 text-slate-700 text-xs font-medium pl-8 pr-3 py-1.5 rounded-lg hover:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-[#2563EB] w-32 placeholder-slate-600"
          />
          <Briefcase className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
        </div>

        {/* Manager filter */}
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition"
        >
          <UserIcon className="w-3.5 h-3.5 text-slate-500" />
          <span>Manager</span>
        </button>

        {/* Department filter */}
        <div className="relative inline-block">
          <input
            type="text"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            placeholder="Department"
            className="bg-white border border-slate-300 text-slate-700 text-xs font-medium pl-8 pr-3 py-1.5 rounded-lg hover:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-[#2563EB] w-32 placeholder-slate-600"
          />
          <Network className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
        </div>

        {/* Location filter */}
        <div className="relative inline-block">
          <input
            type="text"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            placeholder="Location"
            className="bg-white border border-slate-300 text-slate-700 text-xs font-medium pl-8 pr-3 py-1.5 rounded-lg hover:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-[#2563EB] w-32 placeholder-slate-600"
          />
          <MapPin className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
        </div>
      </div>

      {/* Subheader: Count & View Toggle (Image 1) */}
      <div className="flex items-center justify-between pt-2">
        <div className="text-sm font-semibold text-slate-900">
          {filteredPeople.length} {filteredPeople.length === 1 ? 'person' : 'people'}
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

      {/* People Grid / List (Image 1) */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" />
        </div>
      ) : error ? (
        <div className="p-8 text-center text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-xl">
          {error}
        </div>
      ) : filteredPeople.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-white p-8">
          <UserIcon className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800">No people found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {search || selectedTeamId || jobTitleFilter || locationFilter
              ? 'No members match the current filter criteria.'
              : 'Add members to collaborate, assign tasks, and share projects.'}
          </p>
        </div>
      ) : (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 gap-3.5'
              : 'space-y-2.5'
          }
        >
          {filteredPeople.map((person) => {
            const uname = person.username || person.id;
            const hasAvatar = Boolean(person.avatarUrl);

            return (
              <Link
                key={person.id || person.username}
                href={`/u/${encodeURIComponent(uname)}`}
                className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 hover:border-slate-300 hover:shadow-sm transition flex items-center gap-4 cursor-pointer min-h-[76px]"
              >
                {/* Avatar (if photo present, show image; otherwise clean name card like Image 1) */}
                {hasAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={person.avatarUrl}
                    alt={person.name}
                    className="w-14 h-14 rounded-lg object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-sm flex-shrink-0">
                    {person.name
                      ? person.name
                          .split(' ')
                          .map((w: string) => w[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()
                      : 'U'}
                  </div>
                )}

                {/* Name & Details */}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate hover:text-[#2563EB] transition">
                    {person.name}
                  </div>
                  {person.jobTitle && (
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {person.jobTitle}
                    </div>
                  )}
                  {person.teams?.length > 0 && (
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {person.teams.join(', ')}
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Add People Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setShowAddModal(false)}
          />
          <form
            onSubmit={handleSendInvite}
            className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Add People</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Invite a colleague to join your organization and teams.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inviteSuccess && (
              <div className="p-3 bg-emerald-50 text-emerald-700 text-xs rounded-lg border border-emerald-200">
                {inviteSuccess}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@company.com"
                  className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Role</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <option value="member">Member (can participate in projects & teams)</option>
                <option value="admin">Admin (can manage members & teams)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Assign to Team (Optional)
              </label>
              <select
                value={inviteTeamId}
                onChange={(e) => setInviteTeamId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <option value="">None (assign later)</option>
                {teams.map((t) => (
                  <option key={t.id || t._id} value={t.id || t._id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={inviting}
                className="px-4 py-2 bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
              >
                {inviting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Send Invitation
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
