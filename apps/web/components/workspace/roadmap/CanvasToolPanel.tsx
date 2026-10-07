'use client';

import React from 'react';
import type { ToolType } from './useCanvasEngine';
import {
  MousePointer2,
  Hand,
  ZoomIn,
  Pencil,
  Minus,
  ArrowRight,
  Type,
  Square,
  Circle,
  Triangle,
  Hexagon,
  Star,
  MessageSquare,
  Layers,
  CheckSquare,
  Flag,
  Target,
  FolderOpen,
  Calendar,
  User,
  Users,
  FileText,
  Database,
  Image as ImageIcon,
  Link as LinkIcon,
  File as FileIcon,
  Group,
  LayoutGrid,
  X,
  RectangleHorizontal,
  Pill,
  Rocket,
  Gauge,
  Activity,
  Heading,
} from 'lucide-react';

interface CanvasToolPanelProps {
  activeTool: ToolType;
  onToolSelect: (tool: ToolType) => void;
  onGroupAction?: () => void;
  onClose?: () => void;
}

// ---------------------------------------------------------------------------
// Inline SVG icons for shapes not covered by lucide-react
// ---------------------------------------------------------------------------

const DiamondIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className}>
    <polygon points="12,3 21,12 12,21 3,12" />
  </svg>
);

const RoundedRectIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className}>
    <rect x="3" y="6" width="18" height="12" rx="4" ry="4" />
  </svg>
);

const EllipseIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className}>
    <ellipse cx="12" cy="12" rx="9" ry="5.5" />
  </svg>
);

const ConnectorIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className}>
    <line x1="5" y1="19" x2="19" y2="5" />
    <polyline points="13,5 19,5 19,11" />
  </svg>
);

const DataIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className}>
    <polygon points="6,4 20,4 14,20 0,20" />
  </svg>
);

const DocumentIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className}>
    <path d="M6 2 H18 V18 Q15 20 12 18 Q9 16 6 18 Z" />
  </svg>
);

// ---------------------------------------------------------------------------
// Row button (icon + label, like the reference screenshot)
// ---------------------------------------------------------------------------

interface ToolRowProps {
  tool: ToolType;
  label: string;
  shortcut?: string;
  icon: React.ReactNode;
  activeTool: ToolType;
  onToolSelect: (tool: ToolType) => void;
}

function ToolRow({ tool, label, shortcut, icon, activeTool, onToolSelect }: ToolRowProps) {
  const isActive = activeTool === tool;
  return (
    <button
      type="button"
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-label={label}
      aria-pressed={isActive}
      onClick={() => onToolSelect(tool)}
      className={[
        'flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors outline-none w-full',
        isActive
          ? 'bg-blue-50 text-blue-700 font-semibold ring-1 ring-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:ring-blue-500/30'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white',
      ].join(' ')}
    >
      <span className="flex-shrink-0 w-4 h-4 flex items-center justify-center">{icon}</span>
      <span className="truncate flex-1">{label}</span>
    </button>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold text-slate-400 px-1 pt-3 pb-1 select-none">{children}</p>
  );
}

// ---------------------------------------------------------------------------
// Main panel — grouped layout matching reference
// ---------------------------------------------------------------------------

export function CanvasToolPanel({ activeTool, onToolSelect, onGroupAction, onClose }: CanvasToolPanelProps) {
  const handleSelect = (tool: ToolType) => {
    if (tool === 'group') {
      onGroupAction?.();
      return;
    }
    onToolSelect(tool);
  };

  const row = (tool: ToolType, label: string, icon: React.ReactNode, shortcut?: string) => (
    <ToolRow tool={tool} label={label} icon={icon} shortcut={shortcut} activeTool={activeTool} onToolSelect={handleSelect} />
  );

  return (
    <aside
      aria-label="Canvas tool panel"
      className="flex-shrink-0 w-60 bg-white border-r border-slate-200 flex flex-col z-10 select-none"
    >
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-200 shrink-0">
        <span className="text-sm font-bold text-slate-900">Tools</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tools"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {/* ── General ── */}
        <SectionTitle>General</SectionTitle>
        <div className="space-y-0.5">
          {row('select', 'Select', <MousePointer2 className="w-4 h-4" />, 'V')}
          {row('pan', 'Pan', <Hand className="w-4 h-4" />, 'H')}
          {row('zoom', 'Zoom', <ZoomIn className="w-4 h-4" />, 'Z')}
        </div>

        {/* ── Drawing ── */}
        <SectionTitle>Drawing</SectionTitle>
        <div className="space-y-0.5">
          {row('pen', 'Pen', <Pencil className="w-4 h-4" />, 'P')}
          {row('line', 'Line', <Minus className="w-4 h-4" />)}
          {row('connector', 'Connector', <ConnectorIcon />, 'L')}
          {row('arrow', 'Arrow', <ArrowRight className="w-4 h-4" />, 'A')}
        </div>

        {/* ── Shapes (2-col) ── */}
        <SectionTitle>Shapes</SectionTitle>
        <div className="grid grid-cols-2 gap-0.5">
          {row('rectangle', 'Rectangle', <Square className="w-4 h-4" />, 'R')}
          {row('rounded-rectangle', 'Rounded Rect.', <RoundedRectIcon />)}
          {row('circle', 'Circle', <Circle className="w-4 h-4" />, 'C')}
          {row('ellipse', 'Ellipse', <EllipseIcon />)}
          {row('triangle', 'Triangle', <Triangle className="w-4 h-4" />)}
          {row('diamond', 'Diamond', <DiamondIcon />)}
          {row('hexagon', 'Hexagon', <Hexagon className="w-4 h-4" />)}
          {row('star', 'Star', <Star className="w-4 h-4" />)}
        </div>

        {/* ── Flowchart (2-col) ── */}
        <SectionTitle>Flowchart</SectionTitle>
        <div className="grid grid-cols-2 gap-0.5">
          {row('process', 'Process', <RectangleHorizontal className="w-4 h-4" />)}
          {row('decision', 'Decision', <DiamondIcon />)}
          {row('data', 'Data', <DataIcon />)}
          {row('document', 'Document', <DocumentIcon />)}
          {row('database', 'Database', <Database className="w-4 h-4" />)}
          {row('terminator', 'Start / End', <Pill className="w-4 h-4" />)}
        </div>

        {/* ── Klyro Objects (2-col) ── */}
        <div className="mt-2 rounded-xl bg-blue-50/60 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:ring-blue-500/25 p-1.5">
          <p className="text-[10px] font-bold text-blue-700 dark:text-blue-200 px-1 pt-1 pb-1 select-none">
            Klyro Objects <span className="font-medium text-blue-500 dark:text-blue-300/80">— live project data</span>
          </p>
          <div className="grid grid-cols-2 gap-0.5">
            {row('task', 'Task', <CheckSquare className="w-4 h-4" />)}
            {row('project', 'Project', <FolderOpen className="w-4 h-4" />)}
            {row('milestone', 'Milestone', <Flag className="w-4 h-4" />)}
            {row('goal', 'Goal', <Target className="w-4 h-4" />)}
            {row('release', 'Release', <Rocket className="w-4 h-4" />)}
            {row('person', 'Person', <User className="w-4 h-4" />)}
            {row('team', 'Team', <Users className="w-4 h-4" />)}
            {row('date', 'Date', <Calendar className="w-4 h-4" />)}
            {row('metric', 'Metric', <Gauge className="w-4 h-4" />)}
            {row('progress', 'Progress', <Activity className="w-4 h-4" />)}
            {row('header', 'Header', <Heading className="w-4 h-4" />)}
            {row('phase', 'Phase', <Flag className="w-4 h-4" />)}
          </div>
        </div>

        {/* ── Content (2-col) ── */}
        <SectionTitle>Content</SectionTitle>
        <div className="grid grid-cols-2 gap-0.5">
          {row('text', 'Text', <Type className="w-4 h-4" />, 'T')}
          {row('sticky-note', 'Note', <MessageSquare className="w-4 h-4" />, 'N')}
          {row('image', 'Image', <ImageIcon className="w-4 h-4" />)}
          {row('link', 'Link', <LinkIcon className="w-4 h-4" />)}
          {row('file', 'File', <FileIcon className="w-4 h-4" />)}
        </div>

        {/* ── Layout ── */}
        <SectionTitle>Layout</SectionTitle>
        <div className="grid grid-cols-2 gap-0.5">
          {row('frame', 'Frame', <Layers className="w-4 h-4" />)}
          {row('section', 'Section', <LayoutGrid className="w-4 h-4" />)}
          <button
            type="button"
            title="Group selected (Ctrl+G)"
            aria-label="Group selected"
            onClick={() => onGroupAction?.()}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors outline-none w-full"
          >
            <span className="flex-shrink-0 w-4 h-4 flex items-center justify-center">
              <Group className="w-4 h-4" />
            </span>
            <span className="truncate flex-1">Group</span>
          </button>
          <div className="hidden">
            {/* keeps FileText import used for future doc tooling */}
            <FileText className="w-4 h-4" />
          </div>
        </div>
      </div>
    </aside>
  );
}
