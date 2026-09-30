'use client';

import React, { useState, useEffect } from 'react';
import {
  Code2,
  GitBranch,
  FolderKanban,
  ExternalLink,
  ChevronDown,
  Layers,
} from 'lucide-react';
import { ProjectDevelopmentTab } from './ProjectDevelopmentTab';

interface DevelopmentViewProps {
  projects: any[];
  initialProjectId?: string | null;
  onCreateProject?: () => void;
}

export function DevelopmentView({
  projects,
  initialProjectId,
  onCreateProject,
}: DevelopmentViewProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string>(() => {
    if (initialProjectId && projects.some((p) => (p.id || p._id) === initialProjectId)) {
      return initialProjectId;
    }
    return projects[0]?.id || projects[0]?._id || '';
  });

  useEffect(() => {
    if (initialProjectId && projects.some((p) => (p.id || p._id) === initialProjectId)) {
      setSelectedProjectId(initialProjectId);
    } else if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id || projects[0]._id);
    }
  }, [initialProjectId, projects, selectedProjectId]);

  const selectedProject = projects.find(
    (p) => (p.id || p._id) === selectedProjectId
  );

  return (
    <div className="space-y-6">
      {/* Top Header & Project Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Development & VCS</h2>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              GitHub Sync
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Connect repositories, track branches, view pull requests and commit streams.
          </p>
        </div>

        {projects.length > 0 && (
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-slate-500">Project:</label>
            <div className="relative min-w-[200px]">
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-3.5 py-2 pr-9 text-xs font-semibold text-slate-800 shadow-sm focus:outline-none focus:border-primary cursor-pointer"
              >
                {projects.map((p) => {
                  const id = p.id || p._id;
                  return (
                    <option key={id} value={id}>
                      {p.key ? `[${p.key}] ` : ''}{p.name}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      {projects.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <FolderKanban className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No projects found in this workspace</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Create a project first to connect GitHub repositories, branches, pull requests and webhooks.
          </p>
          {onCreateProject && (
            <button
              type="button"
              onClick={onCreateProject}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl text-xs font-semibold shadow-sm hover:bg-primary-hover transition"
            >
              <span>Create Project</span>
            </button>
          )}
        </div>
      ) : selectedProject ? (
        <ProjectDevelopmentTab
          key={selectedProjectId}
          projectId={selectedProjectId}
          projectName={selectedProject.name}
        />
      ) : null}
    </div>
  );
}
