'use client';

import React from 'react';
import { Building2, Plus, Users } from 'lucide-react';

/**
 * §1 — an Organization is the top-level boundary for teams. A Workspace is
 * the personal space, so it can still host teams, but the organization is
 * the canonical home.
 */
export function NoOrganization({
  onCreate,
  onUseWorkspace,
}: {
  onCreate: () => void;
  onUseWorkspace?: () => void;
}) {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="max-w-md text-center">
        <span className="inline-flex w-12 h-12 rounded-2xl bg-primary-soft items-center justify-center mb-3">
          <Building2 className="w-5 h-5 text-primary" />
        </span>
        <h1 className="text-base font-bold text-slate-900">No organization selected</h1>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          Teams live inside an organization — the company that owns the people, the teams and the work.
          Create one to get started, or pick an organization from the switcher in the sidebar.
        </p>
        <div className="mt-4 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-bold transition"
          >
            <Plus className="w-3.5 h-3.5" /> Create organization
          </button>
          {onUseWorkspace && (
            <button
              type="button"
              onClick={onUseWorkspace}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
            >
              <Users className="w-3.5 h-3.5" /> Use my workspace
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
