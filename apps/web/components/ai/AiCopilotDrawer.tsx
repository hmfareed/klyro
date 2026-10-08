'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AiAssistantPanel } from './AiAssistantPanel';

export interface AiCopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string | null;
  projectId?: string | null;
  onMeetingScheduled?: (meeting: any) => void;
}

/**
 * Global AI Copilot Slide-over Drawer (§11, Klyro Missing Parts).
 * Slides in from the right edge on any page via Cmd/Ctrl+J, top-bar button,
 * or sidebar trigger, pre-loaded with the current space/task context.
 */
export function AiCopilotDrawer({
  isOpen,
  onClose,
  workspaceId,
  projectId,
  onMeetingScheduled,
}: AiCopilotDrawerProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close on Escape key
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    },
    [onClose]
  );

  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleKeyDown]);

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mako AI Copilot"
      className="fixed inset-0 z-[120] flex justify-end bg-black/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full sm:w-[540px] md:w-[600px] lg:w-[660px] xl:w-[720px] h-full bg-white dark:bg-surface-sunken border-l border-slate-200 dark:border-line-soft shadow-2xl flex flex-col animate-in slide-in-from-right duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <AiAssistantPanel
          workspaceId={workspaceId || ''}
          projectId={projectId || undefined}
          onClose={onClose}
          onMeetingScheduled={onMeetingScheduled}
        />
      </div>
    </div>,
    document.body
  );
}
