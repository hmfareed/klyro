'use client';

import React, { useState, useEffect } from 'react';
import {
  Video,
  Plus,
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  Circle,
  ExternalLink,
  MoreVertical,
  X,
  Play,
  Square,
  FileText,
  ListTodo,
  ArrowRight,
  Trash2,
  CheckSquare,
  Sparkles,
  Zap,
} from 'lucide-react';
import { MeetingLobby } from '@/components/meetings/MeetingLobby';
import { LiveMeetingRoom } from '@/components/meetings/LiveMeetingRoom';

interface MeetingsViewProps {
  currentWorkspace?: any;
  projects?: any[];
  onScheduleMeeting: () => void;
  onRefreshMeetings?: () => void;
}

export function MeetingsView({
  currentWorkspace,
  projects = [],
  onScheduleMeeting,
  onRefreshMeetings,
}: MeetingsViewProps) {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterProject, setFilterProject] = useState<string>('all');
  const [selectedMeeting, setSelectedMeeting] = useState<any | null>(null);

  // Live call & lobby states
  const [inLobbyMeeting, setInLobbyMeeting] = useState<any | null>(null);
  const [activeMeetingInCall, setActiveMeetingInCall] = useState<{
    meeting: any;
    settings: { isMuted: boolean; isVideoOff: boolean };
  } | null>(null);
  const [creatingInstant, setCreatingInstant] = useState(false);

  // New agenda and action item local inputs in drawer
  const [newAgendaText, setNewAgendaText] = useState('');
  const [newActionItemText, setNewActionItemText] = useState('');
  const [targetProjectId, setTargetProjectId] = useState<string>(projects[0]?.id || projects[0]?._id || '');
  const [savingNotes, setSavingNotes] = useState(false);

  const wsId = currentWorkspace?.id || currentWorkspace?._id;

  const fetchMeetings = async () => {
    if (!wsId) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/v1/workspaces/${wsId}/meetings`);
      if (res.ok) {
        const json = await res.json();
        setMeetings(json.data || []);
      }
    } catch (err) {
      console.error('Failed to load meetings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMeetings();
  }, [wsId]);

  // Status transitions
  const handleUpdateStatus = async (meetingId: string, status: string) => {
    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const json = await res.json();
        setMeetings((prev) => prev.map((m) => ((m.id || m._id) === meetingId ? json.data : m)));
        if (selectedMeeting && (selectedMeeting.id || selectedMeeting._id) === meetingId) {
          setSelectedMeeting(json.data);
        }
        onRefreshMeetings?.();
      }
    } catch (err) {
      console.error('Failed to update meeting status:', err);
    }
  };

  // Save notes
  const handleSaveNotes = async (meetingId: string, notes: string) => {
    try {
      setSavingNotes(true);
      const res = await fetch(`/api/v1/meetings/${meetingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      });
      if (res.ok) {
        const json = await res.json();
        setMeetings((prev) => prev.map((m) => ((m.id || m._id) === meetingId ? json.data : m)));
      }
    } catch (err) {
      console.error('Failed to save meeting notes:', err);
    } finally {
      setSavingNotes(false);
    }
  };

  // Add agenda item
  const handleAddAgendaItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMeeting || !newAgendaText.trim()) return;
    const meetingId = selectedMeeting.id || selectedMeeting._id;
    const agenda = selectedMeeting.agenda || [];
    const updated = [
      ...agenda,
      {
        id: `agenda-${Date.now()}`,
        text: newAgendaText.trim(),
        done: false,
        order: agenda.length,
      },
    ];

    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agenda: updated }),
      });
      if (res.ok) {
        const json = await res.json();
        setSelectedMeeting(json.data);
        setMeetings((prev) => prev.map((m) => ((m.id || m._id) === meetingId ? json.data : m)));
        setNewAgendaText('');
      }
    } catch (err) {
      console.error('Failed to add agenda item:', err);
    }
  };

  // Toggle agenda item
  const handleToggleAgendaItem = async (agendaId: string) => {
    if (!selectedMeeting) return;
    const meetingId = selectedMeeting.id || selectedMeeting._id;
    const agenda = (selectedMeeting.agenda || []).map((item: any) =>
      item.id === agendaId ? { ...item, done: !item.done } : item
    );

    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agenda }),
      });
      if (res.ok) {
        const json = await res.json();
        setSelectedMeeting(json.data);
        setMeetings((prev) => prev.map((m) => ((m.id || m._id) === meetingId ? json.data : m)));
      }
    } catch (err) {
      console.error('Failed to toggle agenda item:', err);
    }
  };

  // Add action item
  const handleAddActionItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMeeting || !newActionItemText.trim()) return;
    const meetingId = selectedMeeting.id || selectedMeeting._id;
    const actionItems = selectedMeeting.actionItems || [];
    const updated = [
      ...actionItems,
      {
        id: `ai-${Date.now()}`,
        text: newActionItemText.trim(),
        done: false,
      },
    ];

    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionItems: updated }),
      });
      if (res.ok) {
        const json = await res.json();
        setSelectedMeeting(json.data);
        setMeetings((prev) => prev.map((m) => ((m.id || m._id) === meetingId ? json.data : m)));
        setNewActionItemText('');
      }
    } catch (err) {
      console.error('Failed to add action item:', err);
    }
  };

  // Convert action item to task
  const handleConvertToTask = async (actionItemId: string) => {
    if (!selectedMeeting) return;
    const meetingId = selectedMeeting.id || selectedMeeting._id;
    const pId = targetProjectId || selectedMeeting.projectId || projects[0]?.id || projects[0]?._id;
    if (!pId) {
      alert('Please select a project to attach the converted task to.');
      return;
    }

    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}/action-items/${actionItemId}/create-task`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: pId }),
      });
      if (res.ok) {
        // Refresh meeting details
        const mRes = await fetch(`/api/v1/meetings/${meetingId}`);
        if (mRes.ok) {
          const mJson = await mRes.json();
          setSelectedMeeting(mJson.data);
          setMeetings((prev) => prev.map((m) => ((m.id || m._id) === meetingId ? mJson.data : m)));
        }
        alert('Action item successfully converted to a project task!');
      }
    } catch (err) {
      console.error('Failed to convert action item to task:', err);
    }
  };

  // Delete meeting
  const handleDeleteMeeting = async (meetingId: string) => {
    if (!confirm('Are you sure you want to cancel and delete this meeting?')) return;
    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}`, { method: 'DELETE' });
      if (res.ok) {
        setMeetings((prev) => prev.filter((m) => (m.id || m._id) !== meetingId));
        setSelectedMeeting(null);
        onRefreshMeetings?.();
      }
    } catch (err) {
      console.error('Failed to delete meeting:', err);
    }
  };

  // Start Instant Huddle
  const handleStartInstantMeeting = async () => {
    if (!wsId) return;
    try {
      setCreatingInstant(true);
      const res = await fetch('/api/v1/meetings/instant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: wsId,
          title: `Instant Huddle (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setMeetings((prev) => [json.data, ...prev]);
        setInLobbyMeeting(json.data);
      }
    } catch (err) {
      console.error('Failed to create instant meeting:', err);
    } finally {
      setCreatingInstant(false);
    }
  };

  // Filter meetings
  const filtered = meetings.filter((m) => {
    const matchStatus = filterStatus === 'all' || m.status === filterStatus;
    const matchProject = filterProject === 'all' || m.projectId === filterProject;
    return matchStatus && matchProject;
  });

  // 1. If currently in live meeting call, render the immersive LiveMeetingRoom
  if (activeMeetingInCall) {
    const mId = activeMeetingInCall.meeting.id || activeMeetingInCall.meeting._id;
    return (
      <div className="fixed inset-0 z-50 bg-slate-950">
        <LiveMeetingRoom
          meetingId={mId}
          projectId={activeMeetingInCall.meeting.projectId}
          initialSettings={activeMeetingInCall.settings}
          onLeave={() => {
            setActiveMeetingInCall(null);
            fetchMeetings();
            onRefreshMeetings?.();
          }}
        />
      </div>
    );
  }

  // 2. If in pre-join meeting lobby, render MeetingLobby
  if (inLobbyMeeting) {
    return (
      <div className="bg-slate-950 rounded-3xl overflow-hidden shadow-2xl p-4 sm:p-6 min-h-[580px]">
        <MeetingLobby
          meeting={inLobbyMeeting}
          onJoin={(settings) => {
            setActiveMeetingInCall({ meeting: inLobbyMeeting, settings });
            setInLobbyMeeting(null);
          }}
          onCancel={() => setInLobbyMeeting(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Team Meetings & Syncs</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Coordinate video standups, sprint planning, architectural reviews, and action items.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            disabled={creatingInstant}
            onClick={handleStartInstantMeeting}
            className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition disabled:opacity-50"
          >
            <Zap className="w-3.5 h-3.5 fill-white" />
            <span>{creatingInstant ? 'Starting...' : 'Instant Huddle'}</span>
          </button>
          <button
            type="button"
            onClick={onScheduleMeeting}
            className="flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-4 h-4 text-slate-500" />
            <span>Schedule Meeting</span>
          </button>
        </div>
      </div>

      {/* 2. Filter Pills */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5">
          {['all', 'scheduled', 'live', 'ended'].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition ${
                filterStatus === status
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {status === 'all' ? 'All Meetings' : status}
            </button>
          ))}
        </div>

        {projects.length > 0 && (
          <select
            value={filterProject}
            onChange={(e) => setFilterProject(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-[#2563EB] shadow-xs"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id || p._id} value={p.id || p._id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* 3. Meetings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((m) => {
          const startDate = new Date(m.scheduledStart);
          const isLive = m.status === 'live';
          const isEnded = m.status === 'ended';
          const linkedProject = projects.find((p) => (p.id || p._id) === m.projectId);

          return (
            <div
              key={m.id || m._id}
              onClick={() => setSelectedMeeting(m)}
              className="bg-white border border-[#EDF1F7] hover:border-[#2563EB]/40 rounded-2xl p-5 shadow-[0_1px_3px_rgba(16,24,40,0.03)] hover:shadow-md transition cursor-pointer flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-3">
                {/* Header Badge */}
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                      isLive
                        ? 'bg-rose-50 border-rose-200 text-rose-600 animate-pulse'
                        : isEnded
                        ? 'bg-slate-50 border-slate-200 text-slate-500'
                        : 'bg-blue-50 border-blue-200 text-[#2563EB]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isLive ? 'bg-rose-500' : isEnded ? 'bg-slate-400' : 'bg-[#2563EB]'
                      }`}
                    />
                    <span>{m.status}</span>
                  </span>

                  {linkedProject && (
                    <span className="text-[10px] font-bold text-slate-500 bg-slate-100 rounded-md px-2 py-0.5 truncate max-w-[120px]">
                      {linkedProject.name}
                    </span>
                  )}
                </div>

                {/* Meeting Title */}
                <div>
                  <h3 className="text-[15px] font-bold text-slate-900 group-hover:text-[#2563EB] transition leading-snug">
                    {m.title}
                  </h3>
                  <div className="flex items-center gap-3 text-xs text-slate-400 mt-2">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{startDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Agenda Counter */}
                <div className="flex items-center gap-4 text-xs text-slate-500 pt-1">
                  <span className="flex items-center gap-1">
                    <ListTodo className="w-3.5 h-3.5 text-slate-400" />
                    <span>{m.agenda?.length || 0} agenda items</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <CheckSquare className="w-3.5 h-3.5 text-slate-400" />
                    <span>{m.actionItems?.length || 0} action items</span>
                  </span>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#2563EB] group-hover:underline flex items-center gap-1">
                  <span>View Details</span>
                  <ArrowRight className="w-3 h-3" />
                </span>

                {isLive ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setInLobbyMeeting(m);
                    }}
                    className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Join Call</span>
                  </button>
                ) : (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleUpdateStatus(m.id || m._id, 'live');
                      setInLobbyMeeting(m);
                    }}
                    className="px-3 py-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" />
                    <span>Start</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full py-16 text-center bg-white border border-dashed border-slate-200 rounded-2xl space-y-3">
            <Video className="w-10 h-10 text-slate-300 mx-auto" />
            <h4 className="text-sm font-bold text-slate-700">No meetings found</h4>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Schedule planning syncs, standups, or backlog reviews with your team.
            </p>
            <button
              type="button"
              onClick={onScheduleMeeting}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white rounded-xl text-xs font-semibold shadow-sm hover:bg-[#1D4ED8] transition"
            >
              <Plus className="w-4 h-4" />
              <span>Schedule First Meeting</span>
            </button>
          </div>
        )}
      </div>

      {/* 4. DETAIL DRAWER */}
      {selectedMeeting && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex justify-end">
          <div className="bg-white w-full max-w-lg h-full p-6 space-y-6 shadow-2xl flex flex-col justify-between overflow-y-auto text-xs">
            <div className="space-y-5">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Meeting Workspace
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedMeeting(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Status and Title */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                      selectedMeeting.status === 'live'
                        ? 'bg-rose-50 border-rose-200 text-rose-600 animate-pulse'
                        : selectedMeeting.status === 'ended'
                        ? 'bg-slate-50 border-slate-200 text-slate-500'
                        : 'bg-blue-50 border-blue-200 text-[#2563EB]'
                    }`}
                  >
                    {selectedMeeting.status}
                  </span>
                  <span className="text-slate-400">
                    Room: <code className="font-mono text-[11px]">{selectedMeeting.roomName || 'unassigned'}</code>
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 leading-snug">
                  {selectedMeeting.title}
                </h2>
                <div className="flex items-center gap-3 text-slate-500 mt-2 text-xs">
                  <span>
                    📅 {new Date(selectedMeeting.scheduledStart).toLocaleDateString()} at{' '}
                    {new Date(selectedMeeting.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span>🌐 {selectedMeeting.timezone || 'UTC'}</span>
                </div>
              </div>

              {/* Live Meeting Controls */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-800">Video Call Session</span>
                  <p className="text-[11px] text-slate-500">LiveKit audio/video bridge</p>
                </div>
                <div className="flex items-center gap-2">
                  {selectedMeeting.status === 'live' ? (
                    <>
                      <button
                        onClick={() => {
                          setInLobbyMeeting(selectedMeeting);
                          setSelectedMeeting(null);
                        }}
                        className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold flex items-center gap-1 shadow-sm"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>Enter Room</span>
                      </button>
                      <button
                        onClick={() => handleUpdateStatus(selectedMeeting.id || selectedMeeting._id, 'ended')}
                        className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg font-semibold flex items-center gap-1"
                      >
                        <Square className="w-3 h-3" />
                        <span>End</span>
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        handleUpdateStatus(selectedMeeting.id || selectedMeeting._id, 'live');
                        setInLobbyMeeting(selectedMeeting);
                        setSelectedMeeting(null);
                      }}
                      className="px-3.5 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-lg font-semibold flex items-center gap-1 shadow-sm"
                    >
                      <Play className="w-3 h-3" />
                      <span>Start Meeting Now</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Agenda Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
                    <ListTodo className="w-4 h-4 text-[#2563EB]" />
                    <span>Meeting Agenda</span>
                  </h3>
                  <span className="text-[11px] text-slate-400 font-medium">
                    {(selectedMeeting.agenda || []).filter((a: any) => a.done).length}/
                    {(selectedMeeting.agenda || []).length} completed
                  </span>
                </div>

                <div className="space-y-2">
                  {(selectedMeeting.agenda || []).map((item: any) => (
                    <div
                      key={item.id}
                      onClick={() => handleToggleAgendaItem(item.id)}
                      className={`p-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition ${
                        item.done ? 'bg-slate-50 border-slate-200 opacity-60 line-through text-slate-400' : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                      }`}
                    >
                      {item.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-300 flex-shrink-0" />
                      )}
                      <span className="flex-1 font-medium">{item.text}</span>
                    </div>
                  ))}

                  <form onSubmit={handleAddAgendaItem} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="Add agenda topic..."
                      value={newAgendaText}
                      onChange={(e) => setNewAgendaText(e.target.value)}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="submit"
                      disabled={!newAgendaText.trim()}
                      className="px-3 py-1.5 bg-[#2563EB] text-white rounded-xl font-semibold disabled:opacity-50"
                    >
                      Add
                    </button>
                  </form>
                </div>
              </div>

              {/* Action Items Section */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
                    <CheckSquare className="w-4 h-4 text-emerald-600" />
                    <span>Decisions & Action Items</span>
                  </h3>
                  <span className="text-[11px] text-slate-400 font-medium">
                    {(selectedMeeting.actionItems || []).length} items
                  </span>
                </div>

                <div className="space-y-2">
                  {(selectedMeeting.actionItems || []).map((ai: any) => (
                    <div
                      key={ai.id}
                      className="p-3 bg-white border border-slate-200 rounded-xl space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-slate-800">{ai.text}</span>
                        {ai.taskId ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex-shrink-0">
                            Converted to Task
                          </span>
                        ) : (
                          <button
                            onClick={() => handleConvertToTask(ai.id)}
                            className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 hover:bg-blue-100 text-[#2563EB] border border-blue-200 flex items-center gap-1 flex-shrink-0 transition"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Create Task</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  <form onSubmit={handleAddActionItem} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="Add agreed deliverable or action item..."
                      value={newActionItemText}
                      onChange={(e) => setNewActionItemText(e.target.value)}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="submit"
                      disabled={!newActionItemText.trim()}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold disabled:opacity-50"
                    >
                      Add Item
                    </button>
                  </form>
                </div>
              </div>

              {/* Collaborative Notes */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-purple-600" />
                    <span>Meeting Notes & Summary</span>
                  </h3>
                  {savingNotes && <span className="text-[10px] text-slate-400">Saving...</span>}
                </div>
                <textarea
                  rows={4}
                  placeholder="Record key decisions, debate points, or context..."
                  defaultValue={selectedMeeting.notes || ''}
                  onBlur={(e) => handleSaveNotes(selectedMeeting.id || selectedMeeting._id, e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleDeleteMeeting(selectedMeeting.id || selectedMeeting._id)}
                className="text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Meeting</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMeeting(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold transition"
              >
                Close Drawer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
