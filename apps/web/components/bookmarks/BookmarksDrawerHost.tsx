'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BookmarksDrawer } from './BookmarksDrawer';

export const OPEN_BOOKMARKS_EVENT = 'klyro:open-bookmarks';

/**
 * Single owner of the Bookmarks drawer. It lives at the root rather than inside
 * a shell component because `/workspace` has no `layout.tsx` and therefore no
 * TopBar — mounting it there was what left the drawer (and the Cmd/Ctrl+B
 * shortcut, and the `klyro:open-bookmarks` event) unreachable on that route.
 */
export function BookmarksDrawerHost() {
  const [open, setOpen] = useState(false);

  const openDrawer = useCallback(() => setOpen(true), []);
  const closeDrawer = useCallback(() => setOpen(false), []);

  useEffect(() => {
    window.addEventListener(OPEN_BOOKMARKS_EVENT, openDrawer);
    return () => window.removeEventListener(OPEN_BOOKMARKS_EVENT, openDrawer);
  }, [openDrawer]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        setOpen((v) => !v);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // No workspaceId on purpose: the drawer then reads the cross-workspace list,
  // matching the sidebar section it is launched from.
  return <BookmarksDrawer isOpen={open} onClose={closeDrawer} />;
}
