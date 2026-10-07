'use client';

import React from 'react';
import { CommandPalette } from '@/components/search/CommandPalette';

export interface CommandSearchProps {
  open: boolean;
  onClose: () => void;
  /** Required by the search endpoint; also scopes results to one workspace. */
  workspaceId?: string | null;
  onOpenAiAssistant?: () => void;
  onOpenCreateTask?: () => void;
  onOpenCreateSpace?: () => void;
}

/**
 * Shell Command Search modal — delegates to the universal enterprise CommandPalette.
 */
export function CommandSearch({
  open,
  onClose,
  workspaceId,
  onOpenAiAssistant,
  onOpenCreateTask,
  onOpenCreateSpace,
}: CommandSearchProps) {
  return (
    <CommandPalette
      isOpen={open}
      onClose={onClose}
      workspaceId={workspaceId}
      onOpenAiAssistant={onOpenAiAssistant}
      onOpenCreateTask={onOpenCreateTask}
      onOpenCreateSpace={onOpenCreateSpace}
    />
  );
}
