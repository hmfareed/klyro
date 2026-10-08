'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  X,
  Search,
  CheckSquare,
  FolderGit2,
  Video,
  FileText,
  MapPin,
  Target,
  MessageSquare,
  Loader2,
  ExternalLink,
  Trash2,
  Bookmark as BookmarkIcon,
  Sparkles,
} from 'lucide-react';
import type { Bookmark, BookmarkResourceType } from '@klyro/types';

interface BookmarksDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string | null;
}

const TABS: { id: BookmarkResourceType | 'all'; label: string; icon: any }[] = [
  { id: 'all', label: 'All', icon: Sparkles },
  { id: 'task', label: 'Tasks', icon: CheckSquare },
  { id: 'project', label: 'Spaces', icon: FolderGit2 },
  { id: 'meeting', label: 'Meetings', icon: Video },
  { id: 'file', label: 'Files', icon: FileText },
  { id: 'roadmap', label: 'Roadmaps', icon: MapPin },
  { id: 'milestone', label: 'Milestones', icon: Target },
  { id: 'message', label: 'Messages', icon: MessageSquare },
];

const RESOURCE_ICONS: Record<BookmarkResourceType, any> = {
  task: CheckSquare,
  project: FolderGit2,
  meeting: Video,
  file: FileText,
  roadmap: MapPin,
  milestone: Target,
  message: MessageSquare,
};

function formatRelativeTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return 'Just now';
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  if (diffInSeconds < 172800) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function BookmarksDrawer({
  isOpen,
  onClose,
  workspaceId,
}: BookmarksDrawerProps) {
  const router = useRouter();
  const [selectedTab, setSelectedTab] = useState<BookmarkResourceType | 'all'>('all');
  const [query, setQuery] = useState('');
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalCount, setTotalCount] = useState(0);

  // Fetch bookmarks
  const fetchBookmarks = useCallback(async () => {
    setLoading(true);
    try {
      const url = new URL('/api/v1/bookmarks', window.location.origin);
      if (workspaceId) {
        url.searchParams.set('workspaceId', workspaceId);
      } else {
        // No active workspace (e.g. /workspace, which has no TopBar to derive one
        // from) — fall back to the cross-workspace list the sidebar uses.
        url.searchParams.set('scope', 'all');
      }
      if (selectedTab !== 'all') {
        url.searchParams.set('resourceType', selectedTab);
      }
      if (query.trim()) {
        url.searchParams.set('q', query.trim());
      }
      url.searchParams.set('limit', '60');

      const res = await fetch(url.toString());
      if (res.ok) {
        const json = await res.json();
        setBookmarks(json?.data?.bookmarks || []);
        setTotalCount(json?.data?.totalCount || 0);
      }
    } catch (err) {
      console.error('Failed to load bookmarks', err);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, selectedTab, query]);

  useEffect(() => {
    if (isOpen) {
      fetchBookmarks();
    }
  }, [isOpen, fetchBookmarks]);

  // Listen for bookmark updates from anywhere in the app
  useEffect(() => {
    const handleUpdate = () => {
      if (isOpen) {
        fetchBookmarks();
      }
    };
    window.addEventListener('klyro:bookmark-updated' as any, handleUpdate);
    return () => window.removeEventListener('klyro:bookmark-updated' as any, handleUpdate);
  }, [isOpen, fetchBookmarks]);

  // Keyboard shortcut Esc
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Remove a single bookmark
  const handleRemove = async (bookmark: Bookmark, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      // Optimistic delete
      setBookmarks((prev) => prev.filter((b) => b.id !== bookmark.id));
      setTotalCount((c) => Math.max(0, c - 1));

      await fetch(`/api/v1/bookmarks/${encodeURIComponent(bookmark.id)}`, {
        method: 'DELETE',
      });

      window.dispatchEvent(
        new CustomEvent('klyro:bookmark-updated', {
          detail: {
            resourceType: bookmark.resourceType,
            resourceId: bookmark.resourceId,
            bookmarked: false,
          },
        })
      );
    } catch (err) {
      fetchBookmarks();
    }
  };

  const handleNavigate = (url: string) => {
    onClose();
    if (url && !url.startsWith('#')) {
      router.push(url);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bookmarks"
      className="fixed inset-0 z-[125] flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full sm:w-[460px] h-full bg-white dark:bg-[#18181B] border-l border-slate-200 dark:border-zinc-800 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 flex items-center justify-center text-amber-500">
              <BookmarkIcon className="w-4 h-4 fill-amber-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                Bookmarks
                {totalCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    {totalCount}
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Your personal bookmarks across Klyro
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search inside Bookmarks */}
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-zinc-800/80 bg-slate-50/50 dark:bg-zinc-900/30">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter bookmarks..."
              className="w-full bg-white dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl pl-9 pr-8 py-1.5 text-xs text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-amber-500 transition"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-slate-100 dark:border-zinc-800/80 overflow-x-auto scrollbar-none bg-slate-50/30 dark:bg-zinc-900/20">
          {TABS.map((tab) => {
            const isActive = selectedTab === tab.id;
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedTab(tab.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition shrink-0 ${
                  isActive
                    ? 'bg-amber-500 text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-200/50 dark:hover:bg-zinc-800/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1 divide-y divide-slate-100 dark:divide-zinc-800/50">
          {loading && bookmarks.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mb-2 text-amber-500" />
              <p className="text-xs">Loading bookmarks...</p>
            </div>
          ) : bookmarks.length === 0 ? (
            <div className="py-24 text-center px-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/40 flex items-center justify-center mx-auto mb-3 text-amber-500">
                <BookmarkIcon className="w-6 h-6 fill-amber-400/30 text-amber-500" />
              </div>
              <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
                {query ? 'No matching bookmarks' : 'No bookmarks yet'}
              </h3>
              <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1 max-w-xs mx-auto">
                {query
                  ? `No bookmarks match "${query}". Try a different filter.`
                  : 'Click the bookmark icon on any task, space, meeting, or file to pin it here for fast access.'}
              </p>
            </div>
          ) : (
            bookmarks.map((bm) => {
              const Icon = RESOURCE_ICONS[bm.resourceType] || BookmarkIcon;
              const dateStr = formatRelativeTime(bm.createdAt.toString());

              return (
                <div
                  key={bm.id}
                  onClick={() => handleNavigate(bm.url)}
                  className="group flex items-center justify-between p-2.5 rounded-xl text-left hover:bg-slate-50 dark:hover:bg-zinc-800/70 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {/* Glyph */}
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-400 group-hover:border-amber-400 transition">
                      <Icon className="w-4 h-4" />
                    </div>

                    {/* Details */}
                    <div className="min-w-0 flex-1 truncate">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                          {bm.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        {bm.subtitle && (
                          <span className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                            {bm.subtitle}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400 dark:text-zinc-500 shrink-0 font-mono">
                          • {dateStr}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right actions */}
                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    <button
                      type="button"
                      onClick={(e) => handleRemove(bm, e)}
                      title="Remove bookmark"
                      className="p-1 rounded-md text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/60 transition"
                    >
                      <BookmarkIcon className="w-4 h-4 fill-amber-400" />
                    </button>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-300 dark:text-zinc-600 opacity-0 group-hover:opacity-100 transition" />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div className="p-3 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/30 text-center text-[11px] text-slate-400">
          <span>Personal bookmarks are only visible to you.</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
