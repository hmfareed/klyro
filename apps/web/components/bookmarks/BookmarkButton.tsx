'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Star, Loader2 } from 'lucide-react';
import type { BookmarkResourceType } from '@klyro/types';

interface BookmarkButtonProps {
  workspaceId: string;
  resourceType: BookmarkResourceType;
  resourceId: string;
  title?: string;
  subtitle?: string;
  url?: string;
  meta?: Record<string, any>;
  className?: string;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BookmarkButton({
  workspaceId,
  resourceType,
  resourceId,
  title,
  subtitle,
  url,
  meta,
  className = '',
  showLabel = false,
  size = 'md',
}: BookmarkButtonProps) {
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialized, setInitialized] = useState(false);

  // Check initial state
  useEffect(() => {
    let active = true;
    if (!resourceId) return;

    fetch(
      `/api/v1/bookmarks/check?resourceType=${encodeURIComponent(resourceType)}&resourceIds=${encodeURIComponent(resourceId)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return;
        if (json?.data && typeof json.data[resourceId] === 'boolean') {
          setIsBookmarked(json.data[resourceId]);
        }
        setInitialized(true);
      })
      .catch(() => {
        if (active) setInitialized(true);
      });

    return () => {
      active = false;
    };
  }, [resourceType, resourceId]);

  // Listen for external toggle events
  useEffect(() => {
    const handleUpdate = (e: CustomEvent) => {
      if (
        e.detail?.resourceType === resourceType &&
        e.detail?.resourceId === resourceId &&
        typeof e.detail?.bookmarked === 'boolean'
      ) {
        setIsBookmarked(e.detail.bookmarked);
      }
    };

    window.addEventListener('klyro:bookmark-updated' as any, handleUpdate);
    return () => window.removeEventListener('klyro:bookmark-updated' as any, handleUpdate);
  }, [resourceType, resourceId]);

  const handleToggle = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      if (loading || !workspaceId || !resourceId) return;

      const nextState = !isBookmarked;
      setIsBookmarked(nextState);
      setLoading(true);

      try {
        const res = await fetch('/api/v1/bookmarks/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspaceId,
            resourceType,
            resourceId,
            title,
            subtitle,
            url,
            meta,
          }),
        });

        if (res.ok) {
          const json = await res.json();
          const finalBookmarked = Boolean(json?.data?.bookmarked);
          setIsBookmarked(finalBookmarked);
          window.dispatchEvent(
            new CustomEvent('klyro:bookmark-updated', {
              detail: { resourceType, resourceId, bookmarked: finalBookmarked },
            })
          );
        } else {
          // Revert optimistic update
          setIsBookmarked(!nextState);
        }
      } catch (err) {
        setIsBookmarked(!nextState);
      } finally {
        setLoading(false);
      }
    },
    [isBookmarked, loading, workspaceId, resourceType, resourceId, title, subtitle, url, meta]
  );

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={loading && !initialized}
      title={isBookmarked ? 'Remove from Saved Items' : 'Save to Bookmarks'}
      aria-label={isBookmarked ? 'Remove from Saved Items' : 'Save to Bookmarks'}
      className={`inline-flex items-center gap-1.5 rounded-lg p-1.5 transition ${
        isBookmarked
          ? 'text-amber-500 hover:text-amber-600 bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60'
          : 'text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
      } ${className}`}
    >
      {loading ? (
        <Loader2 className={`${iconSizes[size]} animate-spin`} />
      ) : (
        <Star
          className={`${iconSizes[size]} transition-transform active:scale-125 ${
            isBookmarked ? 'fill-amber-400 text-amber-500' : ''
          }`}
        />
      )}
      {showLabel && (
        <span className="text-xs font-medium">
          {isBookmarked ? 'Saved' : 'Save'}
        </span>
      )}
    </button>
  );
}
