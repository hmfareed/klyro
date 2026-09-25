'use client';

import React, { useState } from 'react';
import {
  FolderKanban,
  Plus,
  Search,
  Users,
  CheckSquare,
  Globe,
  Lock,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Share2,
  KeyRound,
} from 'lucide-react';

interface ProjectsViewProps {
  projects: any[];
  onSelectProject: (project: any) => void;
  onCreateProject: () => void;
  onShareProject?: (project: any) => void;
  onJoinProject?: () => void;
  currentWorkspaceId?: string | null;
}

export function ProjectsView({ projects, onSelectProject, onCreateProject, onShareProject, onJoinProject, currentWorkspaceId }: ProjectsViewProps) {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  const filtered = projects.filter((p) => {
    const matchSearch =
      p.name?.toLowerCase().includes(search.toLowerCase()) ||
      p.description?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'all' || p.status === filterStatus;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6">
      {/* Top Header & Search Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Workspace Projects</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage your initiatives, milestones, and cross-functional deliverables.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Filter projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#2563EB] w-56"
            />
          </div>

          <button
            type="button"
            onClick={onCreateProject}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </button>

          {onJoinProject && (
            <button
              type="button"
              onClick={onJoinProject}
              className="flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:border-[#2563EB]/50 text-slate-700 rounded-xl text-xs font-semibold shadow-sm transition"
            >
              <KeyRound className="w-4 h-4" />
              <span>Join Project</span>
            </button>
          )}
        </div>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((p) => {
          const progress = p.progress?.percent ?? p.progress ?? 0;
          const counts = p.progress?.counts || { total: 0, done: 0, inProgress: 0 };
          const color = p.color || '#2563EB';

          return (
            <div
              key={p.id || p._id}
              onClick={() => onSelectProject(p)}
              className="bg-white border border-[#EDF1F7] hover:border-[#2563EB]/40 rounded-2xl p-5 shadow-[0_1px_3px_rgba(16,24,40,0.03)] hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-3">
                {/* Header Icon + Key & Visibility */}
                <div className="flex items-start justify-between">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-white text-base shadow-sm"
                    style={{ backgroundColor: color }}
                  >
                    {p.name?.slice(0, 1).toUpperCase() || 'P'}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-500 bg-slate-100 rounded-md px-2 py-0.5">
                      {p.key || 'KLY'}
                    </span>
                    {(p.workspaceId?.toString?.() || p.workspaceId) !== currentWorkspaceId && currentWorkspaceId && (
                      <span
                        className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
                        title="You joined this project via key"
                      >
                        Joined
                      </span>
                    )}
                    {onShareProject && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onShareProject(p);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563EB] hover:bg-blue-50 transition"
                        title="Share project"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span className="text-slate-400 text-xs">
                      {p.visibility === 'public' ? (
                        <span title="Public">
                          <Globe className="w-3.5 h-3.5 text-emerald-500" />
                        </span>
                      ) : (
                        <span title="Workspace Only">
                          <Lock className="w-3.5 h-3.5 text-slate-400" />
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Name & Desc */}
                <div>
                  <h3 className="text-[15px] font-bold text-slate-900 group-hover:text-[#2563EB] transition leading-snug">
                    {p.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                    {p.description || 'No description provided.'}
                  </p>
                </div>
              </div>

              {/* Progress & Stats */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                {/* Progress bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-500 font-medium">Progress</span>
                    <span className="font-bold text-slate-900">{progress}%</span>
                  </div>
                  <div className="w-full bg-[#E9EEF5] rounded-full h-2 overflow-hidden">
                    <div
                      className="h-2 rounded-full transition-all"
                      style={{ width: `${progress}%`, backgroundColor: color }}
                    />
                  </div>
                </div>

                {/* Stats row */}
                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <CheckSquare className="w-3.5 h-3.5 text-slate-400" />
                      <span>{counts.done ?? 0}/{counts.total ?? 0}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>{p.counters?.members ?? 1}</span>
                    </span>
                  </div>

                  <span className="flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] group-hover:translate-x-0.5 transition-transform">
                    <span>Open</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full py-16 text-center bg-white border border-dashed border-slate-200 rounded-2xl space-y-3">
            <FolderKanban className="w-8 h-8 text-slate-300 mx-auto" />
            <h4 className="text-sm font-bold text-slate-700">No projects match your search</h4>
            <p className="text-xs text-slate-400">Try adjusting your filters or create a new project.</p>
            <button
              type="button"
              onClick={onCreateProject}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white rounded-xl text-xs font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Create Project</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
