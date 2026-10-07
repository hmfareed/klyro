'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import { User as UserIcon, Check } from 'lucide-react';

export interface MentionMember {
  id: string;
  name: string;
  username?: string;
  avatarUrl?: string;
  role?: string;
  email?: string;
}

interface MentionSuggestionsPopoverProps {
  members: MentionMember[];
  query: string;
  onSelect: (member: MentionMember) => void;
  onClose: () => void;
  position?: { top?: number; bottom?: number; left?: number; right?: number };
}

const COLORS = [
  'bg-indigo-500',
  'bg-blue-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-purple-500',
  'bg-rose-500',
  'bg-cyan-500',
  'bg-pink-500',
];

function getInitials(name: string): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function getAvatarColor(id: string): string {
  if (!id) return COLORS[0];
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
}

export function MentionSuggestionsPopover({
  members,
  query,
  onSelect,
  onClose,
  position = { bottom: 44, left: 12 },
}: MentionSuggestionsPopoverProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const cleanQuery = query.toLowerCase().trim();

  const filteredMembers = useMemo(() => {
    if (!cleanQuery) return members.slice(0, 8);
    return members
      .filter((m) => {
        const name = (m.name || '').toLowerCase();
        const username = (m.username || '').toLowerCase();
        const email = (m.email || '').toLowerCase();
        return (
          name.includes(cleanQuery) ||
          username.includes(cleanQuery) ||
          email.includes(cleanQuery)
        );
      })
      .slice(0, 8);
  }, [members, cleanQuery]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [cleanQuery]);

  // Keyboard navigation listener
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (filteredMembers.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((prev) => (prev + 1) % filteredMembers.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((prev) => (prev - 1 + filteredMembers.length) % filteredMembers.length);
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        if (filteredMembers[selectedIndex]) {
          onSelect(filteredMembers[selectedIndex]);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [filteredMembers, selectedIndex, onSelect, onClose]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  if (filteredMembers.length === 0) {
    return (
      <div
        ref={containerRef}
        style={{
          position: 'absolute',
          ...position,
          zIndex: 50,
        }}
        className="w-64 max-w-[90vw] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-3 text-xs text-slate-500 animate-in fade-in zoom-in-95 duration-100"
      >
        <div className="flex items-center gap-2 text-slate-400">
          <UserIcon className="w-3.5 h-3.5" />
          <span>No matching members for &quot;@{query}&quot;</span>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        ...position,
        zIndex: 50,
      }}
      role="listbox"
      aria-label="Member mention suggestions"
      className="w-72 max-w-[90vw] max-h-60 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-1.5 animate-in fade-in zoom-in-95 duration-100 backdrop-blur-md"
    >
      <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800 mb-1">
        Mention Member
      </div>
      {filteredMembers.map((member, index) => {
        const isSelected = index === selectedIndex;
        const handle = member.username || member.name.toLowerCase().replace(/\s+/g, '_');
        const colorClass = getAvatarColor(member.id || member.name);

        return (
          <button
            key={member.id || member.email || handle}
            type="button"
            role="option"
            aria-selected={isSelected}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onSelect(member);
            }}
            onMouseEnter={() => setSelectedIndex(index)}
            className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors text-xs ${
              isSelected
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-100 font-medium'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {member.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={member.avatarUrl}
                  alt={member.name}
                  className="w-6 h-6 rounded-full object-cover flex-shrink-0"
                />
              ) : (
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0 ${colorClass}`}
                >
                  {getInitials(member.name)}
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span className="font-semibold text-slate-800 dark:text-slate-100 truncate text-[12px] leading-tight">
                  {member.name}
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-400 truncate leading-tight">
                  @{handle}
                </span>
              </div>
            </div>
            {member.role && (
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded flex-shrink-0">
                {member.role}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
