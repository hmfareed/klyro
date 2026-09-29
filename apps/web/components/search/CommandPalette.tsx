'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  Command,
  ArrowRight,
  Hash,
  FolderGit2,
  CheckSquare,
  User,
  Compass,
  Sparkles,
  Plus,
  X,
  MapPin,
  Loader2,
} from 'lucide-react';
import type {
  GlobalSearchResponse,
  GlobalSearchResultItem,
  GlobalSearchCategory,
} from '@klyro/types';

interface CommandPaletteProps {
  workspaceId: string;
  isOpen?: boolean;
  onClose?: () => void;
  onOpenAiAssistant?: () => void;
}

const CATEGORY_ICONS: Record<GlobalSearchCategory, any> = {
  action: Plus,
  navigation: Compass,
  task: CheckSquare,
  project: FolderGit2,
  channel: Hash,
  person: User,
  roadmap: MapPin,
};

const CATEGORY_LABELS: Record<GlobalSearchCategory, string> = {
  action: 'Quick Actions',
  navigation: 'Navigation',
  task: 'Tasks',
  project: 'Projects',
  channel: 'Channels',
  person: 'Members',
  roadmap: 'Roadmaps',
};

export function CommandPalette({
  workspaceId,
  isOpen: controlledIsOpen,
  onClose: controlledOnClose,
  onOpenAiAssistant,
}: CommandPaletteProps) {
  const router = useRouter();
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;
  const onClose = controlledOnClose || (() => setInternalIsOpen(false));

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<GlobalSearchResponse | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);

  // Global Keyboard Shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          setInternalIsOpen(true);
        }
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      search('');
    } else {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  // Debounced search
  const search = useCallback(
    async (q: string) => {
      setLoading(true);
      try {
        const url = new URL('/api/v1/search', window.location.origin);
        url.searchParams.set('workspaceId', workspaceId);
        if (q.trim()) url.searchParams.set('q', q.trim());

        const res = await fetch(url.toString());
        if (res.ok) {
          const json = await res.json();
          setData(json.data);
          setSelectedIndex(0);
        }
      } catch (err) {
        console.error('Search error', err);
      } finally {
        setLoading(false);
      }
    },
    [workspaceId]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      if (isOpen) {
        search(query);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [query, isOpen, search]);

  // Flattened items list for index-based keyboard navigation
  const flatItems: GlobalSearchResultItem[] = [];
  if (data?.results) {
    const categories: GlobalSearchCategory[] = [
      'action',
      'navigation',
      'task',
      'project',
      'channel',
      'person',
      'roadmap',
    ];
    for (const cat of categories) {
      const items = data.results[cat] || [];
      for (const item of items) {
        flatItems.push(item);
      }
    }
  }

  // Execute selection
  const handleSelect = (item: GlobalSearchResultItem) => {
    onClose();
    if (item.id === 'action-open-ai') {
      onOpenAiAssistant?.();
      return;
    }
    if (item.url.startsWith('#')) {
      // Internal modal triggers
      return;
    }
    router.push(item.url);
  };

  // Keyboard navigation within list
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (flatItems.length ? (prev + 1) % flatItems.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (flatItems.length ? (prev - 1 + flatItems.length) % flatItems.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = flatItems[selectedIndex];
      if (selected) {
        handleSelect(selected);
      }
    }
  };

  if (!isOpen) return null;

  let runningIndex = 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[75vh]">
        {/* Search input header */}
        <div className="flex items-center px-4 py-3 border-b border-slate-200 dark:border-slate-800 gap-3">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or search tasks, projects, channels, people..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          {loading && <Loader2 className="w-4 h-4 text-slate-400 animate-spin shrink-0" />}
          <div className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-500 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded">
              ESC
            </kbd>
          </div>
        </div>

        {/* Results Stream */}
        <div className="flex-1 overflow-y-auto p-2 divide-y divide-slate-100 dark:divide-slate-800/60">
          {flatItems.length === 0 && !loading && (
            <div className="py-12 text-center text-xs text-slate-400">
              No matching results found for "{query}".
            </div>
          )}

          {(
            [
              'action',
              'navigation',
              'task',
              'project',
              'channel',
              'person',
              'roadmap',
            ] as GlobalSearchCategory[]
          ).map((cat) => {
            const items = data?.results[cat] || [];
            if (items.length === 0) return null;

            return (
              <div key={cat} className="py-1.5 first:pt-0 last:pb-0">
                <span className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  {CATEGORY_LABELS[cat]}
                </span>
                <div className="space-y-0.5 mt-0.5">
                  {items.map((item) => {
                    const thisIndex = runningIndex++;
                    const isSelected = thisIndex === selectedIndex;
                    const Icon = CATEGORY_ICONS[item.category] || Compass;

                    return (
                      <button
                        key={item.id}
                        onClick={() => handleSelect(item)}
                        onMouseEnter={() => setSelectedIndex(thisIndex)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition ${
                          isSelected
                            ? 'bg-blue-600 text-white font-medium shadow-sm'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isSelected ? 'text-white' : 'text-slate-400'
                            }`}
                          />
                          <div className="truncate">
                            <span className="text-xs font-semibold block truncate">
                              {item.title}
                            </span>
                            {item.subtitle && (
                              <span
                                className={`text-[10px] block truncate ${
                                  isSelected ? 'text-blue-100' : 'text-slate-400'
                                }`}
                              >
                                {item.subtitle}
                              </span>
                            )}
                          </div>
                        </div>

                        {isSelected && (
                          <div className="flex items-center gap-1 shrink-0 ml-2">
                            <span className="text-[10px] font-medium text-blue-100">Select</span>
                            <ArrowRight className="w-3.5 h-3.5 text-white" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer info */}
        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="font-mono font-bold text-slate-600 dark:text-slate-300">↑↓</kbd> Navigate
            </span>
            <span>
              <kbd className="font-mono font-bold text-slate-600 dark:text-slate-300">↵</kbd> Open
            </span>
          </div>
          <span className="flex items-center gap-1">
            <Command className="w-3 h-3" />
            <span>Klyro Command Bar</span>
          </span>
        </div>
      </div>
    </div>
  );
}
