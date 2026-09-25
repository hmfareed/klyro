'use client';

import type { ToolType } from './useCanvasEngine';
import {
  MousePointer2,
  Hand,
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
} from 'lucide-react';

interface CanvasToolPanelProps {
  activeTool: ToolType;
  onToolSelect: (tool: ToolType) => void;
}

// ---------------------------------------------------------------------------
// Inline SVG icons for shapes not covered by lucide-react
// ---------------------------------------------------------------------------

const DiamondIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    className="w-4 h-4"
  >
    <polygon points="12,3 21,12 12,21 3,12" />
  </svg>
);

const RoundedRectIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    className="w-4 h-4"
  >
    <rect x="3" y="6" width="18" height="12" rx="4" ry="4" />
  </svg>
);

const EllipseIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    className="w-4 h-4"
  >
    <ellipse cx="12" cy="12" rx="9" ry="5.5" />
  </svg>
);

const ConnectorIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    className="w-4 h-4"
  >
    <line x1="5" y1="19" x2="19" y2="5" />
    <polyline points="13,5 19,5 19,11" />
  </svg>
);

// ---------------------------------------------------------------------------
// Section divider
// ---------------------------------------------------------------------------

const Divider = () => <div className="h-px bg-slate-200 my-2 mx-2" />;

// ---------------------------------------------------------------------------
// Section label
// ---------------------------------------------------------------------------

interface SectionLabelProps {
  label: string;
}

const SectionLabel = ({ label }: SectionLabelProps) => (
  <p className="text-[9px] font-semibold uppercase tracking-widest text-slate-400 text-center select-none mb-1 mt-1 leading-none px-1 truncate">
    {label}
  </p>
);

// ---------------------------------------------------------------------------
// Tool button
// ---------------------------------------------------------------------------

interface ToolButtonProps {
  tool: ToolType;
  activeTool: ToolType;
  onToolSelect: (tool: ToolType) => void;
  tooltip: string;
  children: React.ReactNode;
}

const ToolButton = ({
  tool,
  activeTool,
  onToolSelect,
  tooltip,
  children,
}: ToolButtonProps) => {
  const isActive = activeTool === tool;

  return (
    <button
      type="button"
      title={tooltip}
      aria-label={tooltip}
      aria-pressed={isActive}
      onClick={() => onToolSelect(tool)}
      className={[
        'w-10 h-10 rounded-xl flex items-center justify-center mx-auto my-0.5 cursor-pointer transition-all duration-100 outline-none',
        isActive
          ? 'bg-blue-50 border border-blue-200 text-blue-600 shadow-sm'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent',
      ].join(' ')}
    >
      {children}
    </button>
  );
};

// ---------------------------------------------------------------------------
// Main panel
// ---------------------------------------------------------------------------

export function CanvasToolPanel({ activeTool, onToolSelect }: CanvasToolPanelProps) {
  return (
    <aside
      aria-label="Canvas tool panel"
      className="flex-shrink-0 w-12 bg-white border-r border-slate-200 flex flex-col py-3 px-1 overflow-y-auto z-10 select-none"
    >
      {/* ── GENERAL ─────────────────────────────────────────────────────── */}
      <ToolButton
        tool="select"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Select (V)"
      >
        <MousePointer2 className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="pan"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Pan (H)"
      >
        <Hand className="w-4 h-4" />
      </ToolButton>

      <Divider />

      {/* ── SHAPES ──────────────────────────────────────────────────────── */}
      <SectionLabel label="Shapes" />

      <ToolButton
        tool="rectangle"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Rectangle (R)"
      >
        <Square className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="rounded-rectangle"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Rounded Rectangle"
      >
        <RoundedRectIcon />
      </ToolButton>

      <ToolButton
        tool="circle"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Circle (C)"
      >
        <Circle className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="ellipse"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Ellipse"
      >
        <EllipseIcon />
      </ToolButton>

      <ToolButton
        tool="triangle"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Triangle"
      >
        <Triangle className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="diamond"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Diamond"
      >
        <DiamondIcon />
      </ToolButton>

      <ToolButton
        tool="hexagon"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Hexagon"
      >
        <Hexagon className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="star"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Star"
      >
        <Star className="w-4 h-4" />
      </ToolButton>

      <Divider />

      {/* ── CONNECT ─────────────────────────────────────────────────────── */}
      <SectionLabel label="Connect" />

      <ToolButton
        tool="connector"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Connector (L)"
      >
        <ConnectorIcon />
      </ToolButton>

      <Divider />

      {/* ── CONTENT ─────────────────────────────────────────────────────── */}
      <SectionLabel label="Content" />

      <ToolButton
        tool="text"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Text (T)"
      >
        <Type className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="sticky-note"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Sticky Note (N)"
      >
        <MessageSquare className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="frame"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Frame (F)"
      >
        <Layers className="w-4 h-4" />
      </ToolButton>

      <Divider />

      {/* ── KLYRO OBJECTS ───────────────────────────────────────────────── */}
      <SectionLabel label="Klyro" />

      <ToolButton
        tool="task"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Task"
      >
        <CheckSquare className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="milestone"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Milestone"
      >
        <Flag className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="goal"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Goal"
      >
        <Target className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="project"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Project"
      >
        <FolderOpen className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="date"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Date"
      >
        <Calendar className="w-4 h-4" />
      </ToolButton>

      <ToolButton
        tool="person"
        activeTool={activeTool}
        onToolSelect={onToolSelect}
        tooltip="Person"
      >
        <User className="w-4 h-4" />
      </ToolButton>
    </aside>
  );
}
