'use client';

import React from 'react';
import {
  GitBranch,
  Plus,
  Layers,
  Flag,
  Calendar,
} from 'lucide-react';

interface RoadmapViewProps {
  items?: any[];
  onAddItem?: () => void;
}

const LANES = [
  { id: 'core', name: 'Core Initiatives', color: 'bg-indigo-50 border-indigo-200 text-indigo-700' },
  { id: 'frontend', name: 'Frontend & UI', color: 'bg-blue-50 border-blue-200 text-blue-700' },
  { id: 'backend', name: 'Backend & API', color: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
  { id: 'research', name: 'Research & AI', color: 'bg-purple-50 border-purple-200 text-purple-700' },
];

export function RoadmapView({ items = [], onAddItem }: RoadmapViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Delivery Roadmap</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Quarterly milestones and cross-functional feature timeline.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddItem}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-semibold shadow-sm transition self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Roadmap Item</span>
        </button>
      </div>

      {/* Visualizer Timeline Card */}
      <div className="bg-white border border-[#EDF1F7] rounded-2xl p-6 shadow-[0_1px_3px_rgba(16,24,40,0.03)] space-y-5">
        {/* Months / Quarters Bar */}
        <div className="grid grid-cols-4 text-center text-xs font-bold text-slate-600 pb-3 border-b border-slate-200">
          <div className="border-r border-slate-100">Q1</div>
          <div className="border-r border-slate-100">Q2</div>
          <div className="border-r border-slate-100">Q3</div>
          <div>Q4</div>
        </div>

        {items.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto">
              <GitBranch className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-800">No roadmap items scheduled</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Plot your team&apos;s epics, releases, and milestones across quarters to align execution.
            </p>
            {onAddItem && (
              <button
                type="button"
                onClick={onAddItem}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-semibold shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>Create First Roadmap Item</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6 pt-2">
            {LANES.map((lane) => {
              const laneItems = items.filter((item) => item.laneId === lane.id || item.lane === lane.id);
              return (
                <div key={lane.id} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${lane.color}`}>
                      {lane.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 bg-slate-50/70 p-3 rounded-xl border border-slate-100 min-h-[56px] items-center relative">
                    {laneItems.map((item) => (
                      <div
                        key={item.id}
                        className="col-span-2 my-1"
                      >
                        <div className="bg-[#2563EB] text-white text-xs font-semibold py-2 px-3 rounded-xl shadow-sm flex items-center justify-between gap-2 overflow-hidden">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Layers className="w-3.5 h-3.5 flex-shrink-0" />
                            <span className="truncate">{item.title}</span>
                          </div>
                          <span className="text-[10px] font-bold bg-white/20 px-1.5 py-0.5 rounded-full tabular-nums flex-shrink-0">
                            {item.progress || 0}%
                          </span>
                        </div>
                      </div>
                    ))}
                    {laneItems.length === 0 && (
                      <div className="col-span-4 text-center text-xs text-slate-400 italic">
                        No items scheduled for this track
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
