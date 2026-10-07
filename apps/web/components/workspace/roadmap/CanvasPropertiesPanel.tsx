'use client';

import { useRef, useCallback, useState } from 'react';
import type { CanvasObject, CanvasConnection, CanvasStyle, ToolType } from './useCanvasEngine';
import {
  X,
  Lock,
  Eye,
  EyeOff,
  Trash2,
  Copy,
  ArrowUpToLine,
  ArrowDownToLine,
  ChevronUp,
  ChevronDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface CanvasPropertiesPanelProps {
  selectedObjects: CanvasObject[];
  selectedConnections: CanvasConnection[];
  onUpdateObject: (id: string, updates: Partial<CanvasObject>) => void;
  onUpdateConnection: (id: string, updates: Partial<CanvasConnection>) => void;
  onDeleteObject: (id: string) => void;
  onDeleteConnection: (id: string) => void;
  onDuplicateObject: (id: string) => void;
  onBringForward: (id: string) => void;
  onSendBackward: (id: string) => void;
  onBringToFront: (id: string) => void;
  onSendToBack: (id: string) => void;
  onLockObject: (id: string, locked: boolean) => void;
  onHideObject: (id: string, hidden: boolean) => void;
  onConvertToTask?: (id: string) => void;
  roadmapName?: string;
  roadmapDescription?: string;
  onRoadmapMeta?: (patch: { name?: string; description?: string }) => void;
  gridEnabled?: boolean;
  snapEnabled?: boolean;
  onGridToggle?: (enabled: boolean) => void;
  onSnapToggle?: (enabled: boolean) => void;
  zoom?: number;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomToFit?: () => void;
  onAlignSelected?: (alignment: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom') => void;
  onDistributeSelected?: (direction: 'horizontal' | 'vertical') => void;
  allObjects?: CanvasObject[];
  onSelectObjects?: (ids: string[]) => void;
  projectMembers?: Array<{ id?: string; name?: string; role?: string; avatarUrl?: string }>;
  onOpenTask?: (taskId: string, initialTab?: string) => void;
  onLinkTask?: (objectId: string) => void;
}

export const CONNECTION_SEMANTICS = [
  { value: '', label: 'None' },
  { value: 'depends_on', label: 'Depends On' },
  { value: 'blocks', label: 'Blocks' },
  { value: 'leads_to', label: 'Leads To' },
  { value: 'requires', label: 'Requires' },
  { value: 'related_to', label: 'Related To' },
  { value: 'precedes', label: 'Precedes' },
  { value: 'follows', label: 'Follows' },
] as const;

export const TASK_LAYOUTS = ['compact', 'standard', 'detailed', 'progress', 'minimal', 'timeline'] as const;
export const TASK_THEMES = ['blue', 'purple', 'green', 'orange', 'pink', 'neutral'] as const;

// ---------------------------------------------------------------------------
// Primitive components
// ---------------------------------------------------------------------------

interface ToggleSwitchProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  label?: string;
}

function ToggleSwitch({ enabled, onToggle, label }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={label}
      onClick={() => onToggle(!enabled)}
      className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 ${
        enabled ? 'bg-primary' : 'bg-slate-200'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
          enabled ? 'translate-x-4' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

interface ColorSwatchProps {
  value: string;
  onChange: (color: string) => void;
  label?: string;
}

function ColorSwatch({ value, onChange, label }: ColorSwatchProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSwatchClick = useCallback(() => {
    inputRef.current?.click();
  }, []);

  return (
    <button
      type="button"
      aria-label={label ?? 'Pick color'}
      onClick={handleSwatchClick}
      className="relative h-7 w-7 flex-shrink-0 rounded-md border border-slate-200 shadow-sm hover:scale-105 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
      style={{ backgroundColor: value || '#ffffff' }}
    >
      <input
        ref={inputRef}
        type="color"
        value={value || '#ffffff'}
        onChange={(e) => onChange(e.target.value)}
        className="sr-only"
        aria-label={label ?? 'Color picker'}
      />
    </button>
  );
}

interface SectionHeaderProps {
  title: string;
}

function SectionHeader({ title }: SectionHeaderProps) {
  return (
    <div className="px-4 py-3 border-b border-slate-100">
      <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">{title}</span>
    </div>
  );
}

interface LabelProps {
  children: React.ReactNode;
}

function Label({ children }: LabelProps) {
  return <span className="text-[11px] font-semibold text-slate-500">{children}</span>;
}

interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  className?: string;
}

function TextInput({ className = '', ...props }: TextInputProps) {
  return (
    <input
      {...props}
      className={`bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-primary w-full ${className}`}
    />
  );
}

interface NumberInputProps {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
}

function NumberInput({ value, onChange, min, max, step = 1, className = '' }: NumberInputProps) {
  return (
    <input
      type="number"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-primary w-full ${className}`}
    />
  );
}

interface SelectInputProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}

function SelectInput<T extends string>({ value, options, onChange }: SelectInputProps<T>) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-primary w-full"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

interface IconButtonProps {
  onClick: () => void;
  title: string;
  children: React.ReactNode;
  variant?: 'default' | 'danger' | 'active';
  className?: string;
}

function IconButton({ onClick, title, children, variant = 'default', className = '' }: IconButtonProps) {
  const variantClass =
    variant === 'danger'
      ? 'bg-red-50 text-red-500 hover:bg-red-100 border border-red-100'
      : variant === 'active'
        ? 'bg-primary text-white hover:bg-primary-hover border border-primary'
        : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200';

  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`flex items-center justify-center rounded-lg p-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${variantClass} ${className}`}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Object type badge
// ---------------------------------------------------------------------------

const TYPE_BADGE_COLORS: Record<string, string> = {
  shape: 'bg-violet-100 text-violet-700',
  text: 'bg-sky-100 text-sky-700',
  'sticky-note': 'bg-yellow-100 text-yellow-700',
  frame: 'bg-slate-100 text-slate-700',
  section: 'bg-indigo-100 text-indigo-700',
  task: 'bg-blue-100 text-blue-700 dark:bg-blue-500/25 dark:text-blue-200',
  milestone: 'bg-orange-100 text-orange-700',
  goal: 'bg-green-100 text-green-700',
  project: 'bg-indigo-100 text-indigo-700',
  date: 'bg-pink-100 text-pink-700',
  person: 'bg-teal-100 text-teal-700',
  image: 'bg-emerald-100 text-emerald-700',
  link: 'bg-cyan-100 text-cyan-700',
  file: 'bg-slate-100 text-slate-700',
  pen: 'bg-rose-100 text-rose-700',
  line: 'bg-slate-100 text-slate-600',
  arrow: 'bg-slate-100 text-slate-600',
};

function TypeBadge({ type }: { type: string }) {
  const color = TYPE_BADGE_COLORS[type] ?? 'bg-slate-100 text-slate-600';
  return (
    <span className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${color}`}>
      {type}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Linked types (show Klyro Link section)
// ---------------------------------------------------------------------------

const LINKED_TYPES = new Set(['task', 'milestone', 'goal', 'project', 'date', 'person']);

// ---------------------------------------------------------------------------
// Nothing-selected: canvas settings panel
// ---------------------------------------------------------------------------

interface CanvasSettingsPanelProps {
  roadmapName?: string;
  gridEnabled?: boolean;
  snapEnabled?: boolean;
  onGridToggle?: (enabled: boolean) => void;
  onSnapToggle?: (enabled: boolean) => void;
  zoom?: number;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomToFit?: () => void;
}

function CanvasSettingsPanel({
  roadmapName,
  gridEnabled = false,
  snapEnabled = false,
  onGridToggle,
  onSnapToggle,
  zoom = 1,
  onZoomIn,
  onZoomOut,
  onZoomToFit,
}: CanvasSettingsPanelProps) {
  const zoomPct = Math.round(zoom * 100);

  return (
    <div>
      <SectionHeader title="Canvas" />

      {/* Roadmap info */}
      <div className="px-4 py-3 border-b border-slate-100 space-y-2">
        <Label>Roadmap</Label>
        <p className="text-xs text-slate-800 font-medium truncate">{roadmapName ?? 'Untitled Roadmap'}</p>
      </div>

      {/* Grid & Snap */}
      <div className="px-4 py-3 border-b border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <Label>Grid</Label>
          <ToggleSwitch
            enabled={gridEnabled}
            onToggle={(v) => onGridToggle?.(v)}
            label="Toggle grid"
          />
        </div>
        <div className="flex items-center justify-between">
          <Label>Snap to grid</Label>
          <ToggleSwitch
            enabled={snapEnabled}
            onToggle={(v) => onSnapToggle?.(v)}
            label="Toggle snap"
          />
        </div>
      </div>

      {/* Zoom */}
      <div className="px-4 py-3 space-y-3">
        <div className="flex items-center justify-between">
          <Label>Zoom</Label>
          <span className="text-xs font-semibold text-slate-700">{zoomPct}%</span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onZoomOut}
            className="flex-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            −
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            className="flex-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            +
          </button>
        </div>
        <button
          type="button"
          onClick={onZoomToFit}
          className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          Fit to canvas
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Single-object panel sections
// ---------------------------------------------------------------------------

interface ObjectHeaderSectionProps {
  obj: CanvasObject;
  onUpdateObject: (id: string, updates: Partial<CanvasObject>) => void;
  onDeleteObject: (id: string) => void;
  onDuplicateObject: (id: string) => void;
}

function ObjectHeaderSection({
  obj,
  onUpdateObject,
  onDeleteObject,
  onDuplicateObject,
}: ObjectHeaderSectionProps) {
  const hasText = ['shape', 'text', 'sticky-note', 'frame', 'section', 'task', 'milestone', 'goal', 'project', 'date', 'person', 'image', 'link', 'file', 'pen', 'line', 'arrow'].includes(obj.type);

  return (
    <div className="px-4 py-3 border-b border-slate-100 space-y-2">
      <div className="flex items-center gap-2">
        <TypeBadge type={obj.type} />
        {hasText && (
          <input
            type="text"
            value={obj.text ?? ''}
            onChange={(e) => onUpdateObject(obj.id, { text: e.target.value })}
            placeholder="Label…"
            className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-primary flex-1 min-w-0"
          />
        )}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          title="Duplicate"
          onClick={() => onDuplicateObject(obj.id)}
          className="flex flex-1 items-center justify-center gap-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          <Copy size={12} />
          Duplicate
        </button>
        <button
          type="button"
          title="Delete"
          onClick={() => onDeleteObject(obj.id)}
          className="flex flex-1 items-center justify-center gap-1 bg-red-50 hover:bg-red-100 border border-red-100 rounded-lg px-2 py-1.5 text-xs font-medium text-red-500 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <Trash2 size={12} />
          Delete
        </button>
      </div>
    </div>
  );
}

interface PositionSizeSectionProps {
  obj: CanvasObject;
  onUpdateObject: (id: string, updates: Partial<CanvasObject>) => void;
}

function PositionSizeSection({ obj, onUpdateObject }: PositionSizeSectionProps) {
  return (
    <div className="px-4 py-3 border-b border-slate-100 space-y-2">
      <Label>Position &amp; Size</Label>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label>X</Label>
          <NumberInput
            value={Math.round(obj.x)}
            onChange={(v) => onUpdateObject(obj.id, { x: v })}
          />
        </div>
        <div className="space-y-1">
          <Label>Y</Label>
          <NumberInput
            value={Math.round(obj.y)}
            onChange={(v) => onUpdateObject(obj.id, { y: v })}
          />
        </div>
        <div className="space-y-1">
          <Label>W</Label>
          <NumberInput
            value={Math.round(obj.width)}
            min={1}
            onChange={(v) => onUpdateObject(obj.id, { width: Math.max(1, v) })}
          />
        </div>
        <div className="space-y-1">
          <Label>H</Label>
          <NumberInput
            value={Math.round(obj.height)}
            min={1}
            onChange={(v) => onUpdateObject(obj.id, { height: Math.max(1, v) })}
          />
        </div>
      </div>
      <div className="space-y-1">
        <Label>Rotation (deg)</Label>
        <NumberInput
          value={obj.rotation ?? 0}
          min={-360}
          max={360}
          step={1}
          onChange={(v) => onUpdateObject(obj.id, { rotation: v })}
        />
      </div>
    </div>
  );
}

interface AppearanceSectionProps {
  obj: CanvasObject;
  onUpdateObject: (id: string, updates: Partial<CanvasObject>) => void;
}

function AppearanceSection({ obj, onUpdateObject }: AppearanceSectionProps) {
  const style = obj.style;

  const updateStyle = (styleUpdates: Partial<CanvasStyle>) => {
    onUpdateObject(obj.id, { style: { ...style, ...styleUpdates } });
  };

  return (
    <div className="px-4 py-3 border-b border-slate-100 space-y-3">
      <Label>Appearance</Label>

      {/* Fill */}
      <div className="flex items-center justify-between">
        <Label>Fill</Label>
        <ColorSwatch
          value={style.fill ?? '#ffffff'}
          onChange={(c) => updateStyle({ fill: c })}
          label="Fill color"
        />
      </div>

      {/* Stroke */}
      <div className="flex items-center justify-between">
        <Label>Stroke</Label>
        <ColorSwatch
          value={style.stroke ?? '#94a3b8'}
          onChange={(c) => updateStyle({ stroke: c })}
          label="Stroke color"
        />
      </div>

      {/* Stroke width */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <Label>Stroke Width</Label>
          <span className="text-[11px] text-slate-500">{style.strokeWidth ?? 1}px</span>
        </div>
        <input
          type="range"
          min={1}
          max={10}
          step={1}
          value={style.strokeWidth ?? 1}
          onChange={(e) => updateStyle({ strokeWidth: Number(e.target.value) })}
          className="w-full h-1.5 rounded-full accent-[#2563EB]"
        />
      </div>

      {/* Stroke style */}
      <div className="space-y-1">
        <Label>Stroke Style</Label>
        <SelectInput<'solid' | 'dashed' | 'dotted'>
          value={style.strokeDash ?? 'solid'}
          options={[
            { value: 'solid', label: 'Solid' },
            { value: 'dashed', label: 'Dashed' },
            { value: 'dotted', label: 'Dotted' },
          ]}
          onChange={(v) => updateStyle({ strokeDash: v })}
        />
      </div>

      {/* Opacity */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <Label>Opacity</Label>
          <span className="text-[11px] text-slate-500">{style.opacity ?? 100}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={style.opacity ?? 100}
          onChange={(e) => updateStyle({ opacity: Number(e.target.value) })}
          className="w-full h-1.5 rounded-full accent-[#2563EB]"
        />
      </div>

      {/* Border radius */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <Label>Border Radius</Label>
          <span className="text-[11px] text-slate-500">{style.borderRadius ?? 0}px</span>
        </div>
        <input
          type="range"
          min={0}
          max={50}
          step={1}
          value={style.borderRadius ?? 0}
          onChange={(e) => updateStyle({ borderRadius: Number(e.target.value) })}
          className="w-full h-1.5 rounded-full accent-[#2563EB]"
        />
      </div>
    </div>
  );
}

interface TextSectionProps {
  obj: CanvasObject;
  onUpdateObject: (id: string, updates: Partial<CanvasObject>) => void;
}

function TextSection({ obj, onUpdateObject }: TextSectionProps) {
  const style = obj.style;

  const updateStyle = (styleUpdates: Partial<CanvasStyle>) => {
    onUpdateObject(obj.id, { style: { ...style, ...styleUpdates } });
  };

  const hasTextStyle = ['shape', 'text', 'sticky-note', 'frame', 'section', 'task', 'milestone', 'goal', 'project', 'date', 'person', 'image', 'link', 'file'].includes(
    obj.type
  );

  if (!hasTextStyle) return null;

  return (
    <div className="px-4 py-3 border-b border-slate-100 space-y-3">
      <Label>Text</Label>

      {/* Font size */}
      <div className="space-y-1">
        <Label>Font Size</Label>
        <NumberInput
          value={style.fontSize ?? 14}
          min={10}
          max={72}
          step={1}
          onChange={(v) => updateStyle({ fontSize: v })}
        />
      </div>

      {/* Font weight */}
      <div className="space-y-1">
        <Label>Font Weight</Label>
        <SelectInput<string>
          value={style.fontWeight ?? 'normal'}
          options={[
            { value: 'normal', label: 'Normal' },
            { value: '600', label: 'Semibold' },
            { value: 'bold', label: 'Bold' },
          ]}
          onChange={(v) => updateStyle({ fontWeight: v })}
        />
      </div>

      {/* Text align */}
      <div className="space-y-1">
        <Label>Text Align</Label>
        <div className="flex gap-1">
          {(
            [
              { value: 'left', icon: AlignLeft },
              { value: 'center', icon: AlignCenter },
              { value: 'right', icon: AlignRight },
            ] as const
          ).map(({ value, icon: Icon }) => {
            const isActive = (style.textAlign ?? 'left') === value;
            return (
              <button
                key={value}
                type="button"
                title={`Align ${value}`}
                onClick={() => updateStyle({ textAlign: value })}
                className={`flex flex-1 items-center justify-center rounded-lg p-1.5 border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  isActive
                    ? 'bg-primary border-primary text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                }`}
              >
                <Icon size={13} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Text color */}
      <div className="flex items-center justify-between">
        <Label>Text Color</Label>
        <ColorSwatch
          value={style.textColor ?? '#1e293b'}
          onChange={(c) => updateStyle({ textColor: c })}
          label="Text color"
        />
      </div>
    </div>
  );
}

interface LayerSectionProps {
  obj: CanvasObject;
  onBringForward: (id: string) => void;
  onSendBackward: (id: string) => void;
  onBringToFront: (id: string) => void;
  onSendToBack: (id: string) => void;
  onLockObject: (id: string, locked: boolean) => void;
  onHideObject: (id: string, hidden: boolean) => void;
}

function LayerSection({
  obj,
  onBringForward,
  onSendBackward,
  onBringToFront,
  onSendToBack,
  onLockObject,
  onHideObject,
}: LayerSectionProps) {
  return (
    <div className="px-4 py-3 border-b border-slate-100 space-y-2">
      <Label>Layer</Label>

      <div className="grid grid-cols-2 gap-1.5">
        <IconButton title="Bring Forward" onClick={() => onBringForward(obj.id)}>
          <ChevronUp size={13} />
          <span className="ml-1 text-[11px] font-medium">Forward</span>
        </IconButton>
        <IconButton title="Send Backward" onClick={() => onSendBackward(obj.id)}>
          <ChevronDown size={13} />
          <span className="ml-1 text-[11px] font-medium">Backward</span>
        </IconButton>
        <IconButton title="Bring to Front" onClick={() => onBringToFront(obj.id)}>
          <ArrowUpToLine size={13} />
          <span className="ml-1 text-[11px] font-medium">To Front</span>
        </IconButton>
        <IconButton title="Send to Back" onClick={() => onSendToBack(obj.id)}>
          <ArrowDownToLine size={13} />
          <span className="ml-1 text-[11px] font-medium">To Back</span>
        </IconButton>
      </div>

      <div className="flex gap-1.5 pt-0.5">
        <button
          type="button"
          title={obj.locked ? 'Unlock' : 'Lock'}
          onClick={() => onLockObject(obj.id, !obj.locked)}
          className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
            obj.locked
              ? 'bg-amber-50 border-amber-200 text-amber-600 hover:bg-amber-100'
              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Lock size={12} />
          {obj.locked ? 'Locked' : 'Lock'}
        </button>
        <button
          type="button"
          title={obj.hidden ? 'Show' : 'Hide'}
          onClick={() => onHideObject(obj.id, !obj.hidden)}
          className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
            obj.hidden
              ? 'bg-slate-100 border-slate-300 text-slate-400 hover:bg-slate-200'
              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
          }`}
        >
          {obj.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
          {obj.hidden ? 'Hidden' : 'Hide'}
        </button>
      </div>
    </div>
  );
}

interface KlyroLinkSectionProps {
  obj: CanvasObject;
  onConvertToTask?: (id: string) => void;
}

function KlyroLinkSection({ obj, onConvertToTask }: KlyroLinkSectionProps) {
  if (!LINKED_TYPES.has(obj.type) && obj.type !== 'shape') return null;

  const linkedId = obj.linkedTaskId ?? obj.linkedMilestoneId ?? obj.linkedProjectId ?? null;

  return (
    <div className="px-4 py-3 space-y-3">
      <Label>Klyro Link</Label>

      <div className="space-y-1">
        <Label>Linked Task</Label>
        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 truncate">
          {linkedId ? (
            <span className="text-primary font-medium">{linkedId}</span>
          ) : (
            <span className="text-slate-400 italic">Not linked</span>
          )}
        </p>
      </div>

      {obj.type === 'shape' && onConvertToTask && (
        <button
          type="button"
          onClick={() => onConvertToTask(obj.id)}
          className="w-full bg-primary hover:bg-primary-hover text-white rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1"
        >
          Convert to Task
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Single object panel
// ---------------------------------------------------------------------------

interface SingleObjectPanelProps {
  obj: CanvasObject;
  onUpdateObject: (id: string, updates: Partial<CanvasObject>) => void;
  onDeleteObject: (id: string) => void;
  onDuplicateObject: (id: string) => void;
  onBringForward: (id: string) => void;
  onSendBackward: (id: string) => void;
  onBringToFront: (id: string) => void;
  onSendToBack: (id: string) => void;
  onLockObject: (id: string, locked: boolean) => void;
  onHideObject: (id: string, hidden: boolean) => void;
  onConvertToTask?: (id: string) => void;
}

function SingleObjectPanel({
  obj,
  onUpdateObject,
  onDeleteObject,
  onDuplicateObject,
  onBringForward,
  onSendBackward,
  onBringToFront,
  onSendToBack,
  onLockObject,
  onHideObject,
  onConvertToTask,
}: SingleObjectPanelProps) {
  return (
    <div>
      <ObjectHeaderSection
        obj={obj}
        onUpdateObject={onUpdateObject}
        onDeleteObject={onDeleteObject}
        onDuplicateObject={onDuplicateObject}
      />
      <PositionSizeSection obj={obj} onUpdateObject={onUpdateObject} />
      <AppearanceSection obj={obj} onUpdateObject={onUpdateObject} />
      <TextSection obj={obj} onUpdateObject={onUpdateObject} />
      <LayerSection
        obj={obj}
        onBringForward={onBringForward}
        onSendBackward={onSendBackward}
        onBringToFront={onBringToFront}
        onSendToBack={onSendToBack}
        onLockObject={onLockObject}
        onHideObject={onHideObject}
      />
      <KlyroLinkSection obj={obj} onConvertToTask={onConvertToTask} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Multiple objects selected panel
// ---------------------------------------------------------------------------

interface MultiObjectPanelProps {
  count: number;
  onAlignSelected?: (alignment: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom') => void;
  onDistributeSelected?: (direction: 'horizontal' | 'vertical') => void;
  onDeleteAll: () => void;
}

function MultiObjectPanel({
  count,
  onAlignSelected,
  onDistributeSelected,
  onDeleteAll,
}: MultiObjectPanelProps) {
  return (
    <div>
      <SectionHeader title={`${count} objects selected`} />

      {/* Align */}
      <div className="px-4 py-3 border-b border-slate-100 space-y-2">
        <Label>Align</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { alignment: 'left', label: 'Left', icon: '⬤←' },
              { alignment: 'center-h', label: 'Center H', icon: '⬤—' },
              { alignment: 'right', label: 'Right', icon: '→⬤' },
              { alignment: 'top', label: 'Top', icon: '↑' },
              { alignment: 'center-v', label: 'Center V', icon: '—' },
              { alignment: 'bottom', label: 'Bottom', icon: '↓' },
            ] as const
          ).map(({ alignment, label }) => (
            <button
              key={alignment}
              type="button"
              title={label}
              onClick={() => onAlignSelected?.(alignment)}
              className="flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Distribute */}
      <div className="px-4 py-3 border-b border-slate-100 space-y-2">
        <Label>Distribute</Label>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => onDistributeSelected?.('horizontal')}
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            Horizontal
          </button>
          <button
            type="button"
            onClick={() => onDistributeSelected?.('vertical')}
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            Vertical
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="px-4 py-3 space-y-2">
        <button
          type="button"
          onClick={onDeleteAll}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-100 bg-red-50 px-2 py-1.5 text-xs font-medium text-red-500 hover:bg-red-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <Trash2 size={12} />
          Delete All
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Connection selected panel
// ---------------------------------------------------------------------------

interface ConnectionPanelProps {
  conn: CanvasConnection;
  onUpdateConnection: (id: string, updates: Partial<CanvasConnection>) => void;
  onDeleteConnection: (id: string) => void;
}

function ConnectionPanel({ conn, onUpdateConnection, onDeleteConnection }: ConnectionPanelProps) {
  const updateStyle = (styleUpdates: Partial<CanvasStyle>) => {
    onUpdateConnection(conn.id, { style: { ...conn.style, ...styleUpdates } });
  };

  return (
    <div>
      <SectionHeader title="Connector" />

      {/* Delete */}
      <div className="px-4 py-3 border-b border-slate-100">
        <button
          type="button"
          onClick={() => onDeleteConnection(conn.id)}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-100 bg-red-50 px-2 py-1.5 text-xs font-medium text-red-500 hover:bg-red-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <Trash2 size={12} />
          Delete Connector
        </button>
      </div>

      {/* Connector properties */}
      <div className="px-4 py-3 border-b border-slate-100 space-y-3">
        {/* Connector type */}
        <div className="space-y-1">
          <Label>Type</Label>
          <SelectInput<'straight' | 'curved' | 'elbow' | 'bezier'>
            value={conn.connectorType}
            options={[
              { value: 'straight', label: 'Straight' },
              { value: 'curved', label: 'Curved' },
              { value: 'elbow', label: 'Elbow' },
              { value: 'bezier', label: 'Bezier' },
            ]}
            onChange={(v) => onUpdateConnection(conn.id, { connectorType: v })}
          />
        </div>

        {/* Start arrow */}
        <div className="space-y-1">
          <Label>Start</Label>
          <SelectInput<'none' | 'arrow' | 'circle' | 'diamond'>
            value={conn.startArrow}
            options={[
              { value: 'none', label: 'None' },
              { value: 'arrow', label: 'Arrow' },
              { value: 'circle', label: 'Circle' },
              { value: 'diamond', label: 'Diamond' },
            ]}
            onChange={(v) => onUpdateConnection(conn.id, { startArrow: v })}
          />
        </div>

        {/* End arrow */}
        <div className="space-y-1">
          <Label>End</Label>
          <SelectInput<'none' | 'arrow' | 'circle' | 'diamond'>
            value={conn.endArrow}
            options={[
              { value: 'none', label: 'None' },
              { value: 'arrow', label: 'Arrow' },
              { value: 'circle', label: 'Circle' },
              { value: 'diamond', label: 'Diamond' },
            ]}
            onChange={(v) => onUpdateConnection(conn.id, { endArrow: v })}
          />
        </div>
      </div>

      {/* Style properties */}
      <div className="px-4 py-3 border-b border-slate-100 space-y-3">
        {/* Stroke width */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <Label>Stroke Width</Label>
            <span className="text-[11px] text-slate-500">{conn.style.strokeWidth ?? 1}px</span>
          </div>
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={conn.style.strokeWidth ?? 1}
            onChange={(e) => updateStyle({ strokeWidth: Number(e.target.value) })}
            className="w-full h-1.5 rounded-full accent-[#2563EB]"
          />
        </div>

        {/* Stroke style */}
        <div className="space-y-1">
          <Label>Style</Label>
          <SelectInput<'solid' | 'dashed' | 'dotted'>
            value={conn.style.strokeDash ?? 'solid'}
            options={[
              { value: 'solid', label: 'Solid' },
              { value: 'dashed', label: 'Dashed' },
              { value: 'dotted', label: 'Dotted' },
            ]}
            onChange={(v) => updateStyle({ strokeDash: v })}
          />
        </div>

        {/* Stroke color */}
        <div className="flex items-center justify-between">
          <Label>Color</Label>
          <ColorSwatch
            value={conn.style.stroke ?? '#94a3b8'}
            onChange={(c) => updateStyle({ stroke: c })}
            label="Connector color"
          />
        </div>
      </div>

      {/* Label & semantic */}
      <div className="px-4 py-3 space-y-3">
        <div className="space-y-1">
          <Label>Label</Label>
          <TextInput
            type="text"
            value={conn.label ?? ''}
            onChange={(e) => onUpdateConnection(conn.id, { label: e.target.value })}
            placeholder="Connection label…"
          />
        </div>
        <div className="space-y-1">
          <Label>Relationship</Label>
          <SelectInput<string>
            value={conn.semanticType ?? ''}
            options={CONNECTION_SEMANTICS.map((s) => ({ value: s.value, label: s.label }))}
            onChange={(v) => onUpdateConnection(conn.id, { semanticType: v })}
          />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Multiple connections selected panel
// ---------------------------------------------------------------------------

interface MultiConnectionPanelProps {
  connections: CanvasConnection[];
  onUpdateConnection: (id: string, updates: Partial<CanvasConnection>) => void;
  onDeleteConnection: (id: string) => void;
}

function MultiConnectionPanel({ connections, onUpdateConnection, onDeleteConnection }: MultiConnectionPanelProps) {
  const handleDeleteAll = () => {
    connections.forEach((c) => onDeleteConnection(c.id));
  };

  const handleBulkStyleUpdate = (styleUpdates: Partial<CanvasStyle>) => {
    connections.forEach((c) =>
      onUpdateConnection(c.id, { style: { ...c.style, ...styleUpdates } })
    );
  };

  return (
    <div>
      <SectionHeader title={`${connections.length} connectors selected`} />
      <div className="px-4 py-3 border-b border-slate-100 space-y-3">
        <div className="space-y-1">
          <Label>Stroke Width (all)</Label>
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            defaultValue={1}
            onChange={(e) => handleBulkStyleUpdate({ strokeWidth: Number(e.target.value) })}
            className="w-full h-1.5 rounded-full accent-[#2563EB]"
          />
        </div>
        <div className="space-y-1">
          <Label>Style (all)</Label>
          <SelectInput<'solid' | 'dashed' | 'dotted'>
            value="solid"
            options={[
              { value: 'solid', label: 'Solid' },
              { value: 'dashed', label: 'Dashed' },
              { value: 'dotted', label: 'Dotted' },
            ]}
            onChange={(v) => handleBulkStyleUpdate({ strokeDash: v })}
          />
        </div>
        <div className="flex items-center justify-between">
          <Label>Color (all)</Label>
          <ColorSwatch
            value="#94a3b8"
            onChange={(c) => handleBulkStyleUpdate({ stroke: c })}
            label="Bulk connector color"
          />
        </div>
      </div>
      <div className="px-4 py-3">
        <button
          type="button"
          onClick={handleDeleteAll}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-100 bg-red-50 px-2 py-1.5 text-xs font-medium text-red-500 hover:bg-red-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <Trash2 size={12} />
          Delete All
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mixed selection (objects + connections)
// ---------------------------------------------------------------------------

interface MixedSelectionPanelProps {
  objectCount: number;
  connectionCount: number;
  onDeleteAll: () => void;
}

function MixedSelectionPanel({ objectCount, connectionCount, onDeleteAll }: MixedSelectionPanelProps) {
  return (
    <div>
      <SectionHeader title="Mixed selection" />
      <div className="px-4 py-3 space-y-3">
        <p className="text-xs text-slate-500">
          {objectCount} object{objectCount !== 1 ? 's' : ''} and{' '}
          {connectionCount} connector{connectionCount !== 1 ? 's' : ''} selected.
        </p>
        <button
          type="button"
          onClick={onDeleteAll}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-100 bg-red-50 px-2 py-1.5 text-xs font-medium text-red-500 hover:bg-red-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <Trash2 size={12} />
          Delete All Selected
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------

function EmptyHint() {
  return (
    <div className="px-4 py-6 flex flex-col items-center gap-2 text-center">
      <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center">
        <span className="text-slate-400 text-sm select-none">✦</span>
      </div>
      <p className="text-[11px] text-slate-400 leading-relaxed">
        Click an object or connector to see its properties here.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Enterprise contextual panels (spec §24-28)
// ---------------------------------------------------------------------------

function RoadmapPanel(props: {
  roadmapName?: string;
  roadmapDescription?: string;
  onRoadmapMeta?: (patch: { name?: string; description?: string }) => void;
  gridEnabled?: boolean;
  snapEnabled?: boolean;
  onGridToggle?: (v: boolean) => void;
  onSnapToggle?: (v: boolean) => void;
  zoom?: number;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomToFit?: () => void;
}) {
  return (
    <div>
      <SectionHeader title="Roadmap" />
      <div className="px-4 py-3 space-y-2 border-b border-slate-100">
        <Label>Name</Label>
        <TextInput value={props.roadmapName ?? ''} onChange={(e) => props.onRoadmapMeta?.({ name: e.target.value })} placeholder="Roadmap name" />
        <Label>Description</Label>
        <textarea
          value={props.roadmapDescription ?? ''}
          onChange={(e) => props.onRoadmapMeta?.({ description: e.target.value })}
          placeholder="From idea to launch — building together."
          rows={2}
          className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-primary w-full"
        />
      </div>
      <div className="px-4 py-3 border-b border-slate-100 space-y-3">
        <Label>Canvas</Label>
        <div className="flex items-center justify-between">
          <Label>Grid</Label>
          <ToggleSwitch enabled={!!props.gridEnabled} onToggle={(v) => props.onGridToggle?.(v)} label="Toggle grid" />
        </div>
        <div className="flex items-center justify-between">
          <Label>Snap</Label>
          <ToggleSwitch enabled={!!props.snapEnabled} onToggle={(v) => props.onSnapToggle?.(v)} label="Toggle snap" />
        </div>
        <div className="flex items-center justify-between">
          <Label>Zoom</Label>
          <span className="text-xs font-semibold text-slate-700">{Math.round((props.zoom ?? 1) * 100)}%</span>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={props.onZoomOut} className="flex-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700">−</button>
          <button type="button" onClick={props.onZoomIn} className="flex-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700">+</button>
        </div>
        <button type="button" onClick={props.onZoomToFit} className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700">Fit to canvas</button>
      </div>
    </div>
  );
}

function TaskElitePanel(props: {
  obj: CanvasObject;
  onUpdateObject: (id: string, updates: Partial<CanvasObject>) => void;
  onDeleteObject: (id: string) => void;
  onDuplicateObject: (id: string) => void;
  onConvertToTask?: (id: string) => void;
  projectMembers?: Array<{ id?: string; name?: string; role?: string }>;
  onOpenTask?: (taskId: string, initialTab?: string) => void;
  onLinkTask?: (objectId: string) => void;
  updateLive: (id: string, patch: Record<string, unknown>) => void;
  updateStyle: (id: string, patch: Partial<CanvasStyle>) => void;
}) {
  const { obj } = props;
  const live = (obj.liveData ?? {}) as Record<string, unknown>;
  const show = (live.show ?? { key: true, status: true, assignee: true, dates: true, progress: true, priority: true }) as Record<string, boolean>;
  const toggleShow = (k: string) => props.updateLive(obj.id, { show: { ...show, [k]: !show[k] } });
  const linkedTaskId = obj.linkedTaskId ?? (live.taskId as string | undefined) ?? '';
  return (
    <div>
      <SectionHeader title={`Task ${typeof live.key === 'string' && live.key ? `· ${live.key}` : ''}`} />
      <div className="px-4 py-3 space-y-2 border-b border-slate-100">
        <Label>Title</Label>
        <TextInput value={obj.text ?? ''} onChange={(e) => props.onUpdateObject(obj.id, { text: e.target.value })} placeholder="Task title" />
        <div className="flex gap-2">
          <button type="button" onClick={() => props.onDuplicateObject(obj.id)} className="flex-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600">Duplicate</button>
          <button type="button" onClick={() => props.onDeleteObject(obj.id)} className="flex-1 bg-red-50 hover:bg-red-100 border border-red-100 rounded-lg px-2 py-1.5 text-xs font-medium text-red-500">Delete</button>
        </div>
        {linkedTaskId ? (
          <button type="button" onClick={() => props.onOpenTask?.(String(linkedTaskId))} className="w-full bg-blue-50 hover:bg-blue-100 border border-blue-200 dark:bg-blue-500/20 dark:hover:bg-blue-500/30 dark:border-blue-500/40 rounded-lg px-2 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-200">Open Task ↗</button>
        ) : (
          <button type="button" onClick={() => props.onLinkTask?.(obj.id) ?? props.onConvertToTask?.(obj.id)} className="w-full bg-primary hover:bg-primary-hover text-white rounded-lg px-2 py-1.5 text-xs font-semibold">Link / Create task</button>
        )}
        <div className="space-y-1">
          <Label>Assignee</Label>
          <select
            value={(live.assignee as string | undefined) ?? ''}
            onChange={(e) => props.updateLive(obj.id, { assignee: e.target.value })}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 w-full"
          >
            <option value="">Unassigned</option>
            {(props.projectMembers ?? []).map((m) => (
              <option key={m.id ?? m.name} value={m.name ?? ''}>{m.name}{m.role ? ` — ${m.role}` : ''}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label>Status</Label>
            <SelectInput<string>
              value={(live.status as string | undefined) ?? 'planned'}
              options={[{ value: 'planned', label: 'Planned' }, { value: 'in_progress', label: 'In Progress' }, { value: 'review', label: 'Review' }, { value: 'done', label: 'Done' }, { value: 'blocked', label: 'Blocked' }, { value: 'not_started', label: 'Not Started' }]}
              onChange={(v) => props.updateLive(obj.id, { status: v })}
            />
          </div>
          <div className="space-y-1">
            <Label>Priority</Label>
            <SelectInput<string>
              value={(live.priority as string | undefined) ?? 'medium'}
              options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'critical', label: 'Critical' }]}
              onChange={(v) => props.updateLive(obj.id, { priority: v })}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label>Start</Label>
            <TextInput type="date" value={String(live.start ?? live.startDate ?? '').slice(0, 10)} onChange={(e) => props.updateLive(obj.id, { start: e.target.value, startDate: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Due</Label>
            <TextInput type="date" value={String(live.end ?? live.dueDate ?? '').slice(0, 10)} onChange={(e) => props.updateLive(obj.id, { end: e.target.value, dueDate: e.target.value })} />
          </div>
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between"><Label>Progress</Label><span className="text-[11px] text-slate-500">{Math.round(Number(live.progress ?? 0))}%</span></div>
          <input type="range" min={0} max={100} value={Number(live.progress ?? 0)} onChange={(e) => props.updateLive(obj.id, { progress: Number(e.target.value) })} className="w-full accent-[#2563EB]" />
        </div>
      </div>
      <div className="px-4 py-3 space-y-3 border-b border-slate-100">
        <Label>Display</Label>
        <div className="space-y-1">
          <Label>Layout</Label>
          <SelectInput<string>
            value={(live.displayMode as string | undefined) ?? 'detailed'}
            options={TASK_LAYOUTS.map((l) => ({ value: l, label: l[0].toUpperCase() + l.slice(1) }))}
            onChange={(v) => props.updateLive(obj.id, { displayMode: v })}
          />
        </div>
        <div className="space-y-1">
          <Label>Theme</Label>
          <SelectInput<string>
            value={(live.theme as string | undefined) ?? 'blue'}
            options={TASK_THEMES.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }))}
            onChange={(v) => props.updateLive(obj.id, { theme: v })}
          />
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {['key', 'status', 'assignee', 'dates', 'progress', 'priority'].map((k) => (
            <label key={k} className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 capitalize">
              <input type="checkbox" checked={!!show[k]} onChange={() => toggleShow(k)} className="accent-[#2563EB]" /> {k}
            </label>
          ))}
        </div>
      </div>
      <div className="px-4 py-3 space-y-3">
        <Label>Style</Label>
        <div className="flex items-center justify-between">
          <Label>Background</Label>
          <ColorSwatch value={obj.style?.fill ?? '#ffffff'} onChange={(c) => props.updateStyle(obj.id, { fill: c })} label="Background" />
        </div>
        <div className="flex items-center justify-between">
          <Label>Accent</Label>
          <ColorSwatch value={obj.style?.accentColor ?? '#2563EB'} onChange={(c) => props.updateStyle(obj.id, { accentColor: c })} label="Accent" />
        </div>
        <div className="space-y-1">
          <Label>Shadow</Label>
          <SelectInput<'none' | 'soft' | 'medium'>
            value={obj.style?.shadow ?? 'soft'}
            options={[{ value: 'none', label: 'None' }, { value: 'soft', label: 'Soft' }, { value: 'medium', label: 'Medium' }]}
            onChange={(v) => props.updateStyle(obj.id, { shadow: v })}
          />
        </div>
      </div>
    </div>
  );
}

function KlyroObjectPanel(props: {
  obj: CanvasObject;
  onUpdateObject: (id: string, updates: Partial<CanvasObject>) => void;
  updateLive: (id: string, patch: Record<string, unknown>) => void;
  updateStyle: (id: string, patch: Partial<CanvasStyle>) => void;
  projectMembers?: Array<{ id?: string; name?: string; role?: string }>;
  onOpenTask?: (taskId: string, initialTab?: string) => void;
}) {
  const { obj } = props;
  const live = (obj.liveData ?? {}) as Record<string, unknown>;
  return (
    <div>
      <SectionHeader title={obj.type.toUpperCase()} />
      <div className="px-4 py-3 space-y-2 border-b border-slate-100">
        <Label>Name</Label>
        <TextInput value={obj.text ?? ''} onChange={(e) => props.onUpdateObject(obj.id, { text: e.target.value })} placeholder={`${obj.type} name`} />
        {(obj.type === 'phase' || obj.type === 'milestone' || obj.type === 'release' || obj.type === 'date') && (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label>Start / Date</Label>
              <TextInput type="date" value={String(live.start ?? live.date ?? '').slice(0, 10)} onChange={(e) => props.updateLive(obj.id, { start: e.target.value, date: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>End</Label>
              <TextInput type="date" value={String(live.end ?? '').slice(0, 10)} onChange={(e) => props.updateLive(obj.id, { end: e.target.value })} />
            </div>
          </div>
        )}
        {obj.type === 'header' && (
          <>
            <Label>Description</Label>
            <textarea value={String(live.description ?? '')} onChange={(e) => props.updateLive(obj.id, { description: e.target.value })} rows={2} className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs w-full" />
            <Label>Icon</Label>
            <TextInput value={String(live.icon ?? '')} onChange={(e) => props.updateLive(obj.id, { icon: e.target.value })} placeholder="🚀" />
          </>
        )}
        {obj.type === 'metric' && (
          <>
            <Label>Metric</Label>
            <SelectInput<string>
              value={String(live.metric ?? 'tasks')}
              options={['tasks', 'completed_tasks', 'open_tasks', 'milestones', 'team_members', 'project_progress', 'releases', 'custom'].map((m) => ({ value: m, label: m.replace(/_/g, ' ') }))}
              onChange={(v) => props.updateLive(obj.id, { metric: v })}
            />
            <Label>Value (auto when linked)</Label>
            <NumberInput value={Number(live.value ?? 0)} onChange={(v) => props.updateLive(obj.id, { value: v })} />
          </>
        )}
        {obj.type === 'progress' && (
          <>
            <Label>Source</Label>
            <SelectInput<string>
              value={String(live.source ?? 'manual')}
              options={['manual', 'task_completion', 'project_completion', 'milestone_completion', 'custom_metric'].map((m) => ({ value: m, label: m.replace(/_/g, ' ') }))}
              onChange={(v) => props.updateLive(obj.id, { source: v })}
            />
            <Label>Value %</Label>
            <NumberInput value={Number(live.value ?? live.progress ?? 0)} min={0} max={100} onChange={(v) => props.updateLive(obj.id, { value: v, progress: v })} />
          </>
        )}
        {obj.type === 'release' && (
          <>
            <Label>Version</Label>
            <TextInput value={String(live.version ?? '')} onChange={(e) => props.updateLive(obj.id, { version: e.target.value })} placeholder="v1.0" />
          </>
        )}
        {obj.type === 'person' && (
          <>
            <Label>Role</Label>
            <TextInput value={String(live.role ?? '')} onChange={(e) => props.updateLive(obj.id, { role: e.target.value })} placeholder="Role" />
            <Label>Avatar URL</Label>
            <TextInput value={String(live.avatarUrl ?? '')} onChange={(e) => props.updateLive(obj.id, { avatarUrl: e.target.value })} placeholder="https://…" />
          </>
        )}
        <div className="flex items-center justify-between pt-1">
          <Label>Fill</Label>
          <ColorSwatch value={obj.style?.fill ?? '#ffffff'} onChange={(c) => props.updateStyle(obj.id, { fill: c })} label="Fill" />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

export default function CanvasPropertiesPanel({
  selectedObjects,
  selectedConnections,
  onUpdateObject,
  onUpdateConnection,
  onDeleteObject,
  onDeleteConnection,
  onDuplicateObject,
  onBringForward,
  onSendBackward,
  onBringToFront,
  onSendToBack,
  onLockObject,
  onHideObject,
  onConvertToTask,
  roadmapName,
  roadmapDescription,
  onRoadmapMeta,
  gridEnabled,
  snapEnabled,
  onGridToggle,
  onSnapToggle,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomToFit,
  onAlignSelected,
  onDistributeSelected,
  allObjects,
  onSelectObjects,
  projectMembers,
  onOpenTask,
  onLinkTask,
}: CanvasPropertiesPanelProps) {
  const [tab, setTab] = useState<'properties' | 'layers'>('properties');
  const hasObjects = selectedObjects.length > 0;
  const hasConnections = selectedConnections.length > 0;
  const nothingSelected = !hasObjects && !hasConnections;
  const onlyObjects = hasObjects && !hasConnections;
  const onlyConnections = !hasObjects && hasConnections;
  const mixed = hasObjects && hasConnections;
  const single = onlyObjects && selectedObjects.length === 1 ? selectedObjects[0] : null;

  const handleDeleteAllObjects = () => {
    selectedObjects.forEach((o) => onDeleteObject(o.id));
  };

  const handleDeleteAllConnections = () => {
    selectedConnections.forEach((c) => onDeleteConnection(c.id));
  };

  const handleDeleteAllMixed = () => {
    handleDeleteAllObjects();
    handleDeleteAllConnections();
  };

  const updateLive = (id: string, patch: Record<string, unknown>) => {
    const obj = selectedObjects.find((o) => o.id === id) ?? single;
    if (!obj) return;
    onUpdateObject(id, { liveData: { ...(obj.liveData ?? {}), ...patch } });
  };

  const updateStyle = (id: string, patch: Partial<CanvasStyle>) => {
    const obj = selectedObjects.find((o) => o.id === id) ?? single;
    if (!obj) return;
    onUpdateObject(id, { style: { ...obj.style, ...patch } });
  };

  const layers = (() => {
    const src = allObjects ?? selectedObjects;
    const groups: Record<string, CanvasObject[]> = {};
    for (const o of src) {
      const g = layerGroupFor(o.type);
      (groups[g] ??= []).push(o);
    }
    return groups;
  })();

  return (
    <aside className="w-72 flex-shrink-0 border-l border-slate-200 bg-white overflow-y-auto flex flex-col">
      <div className="flex items-center gap-1 px-3 pt-3 shrink-0">
        {(['properties', 'layers'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-bold capitalize transition ${tab === t ? 'bg-slate-900 text-white dark:bg-[#0C66E4] dark:text-white' : 'bg-slate-100 text-slate-500 hover:text-slate-800'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'layers' ? (
        <div className="py-2">
          <SectionHeader title="Layers" />
          {Object.keys(layers).length === 0 && <EmptyHint />}
          {Object.entries(layers).map(([group, items]) => (
            <div key={group} className="px-3 py-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">{group} ({items.length})</div>
              <div className="space-y-1">
                {items.map((o) => {
                  const isSel = selectedObjects.some((s) => s.id === o.id);
                  return (
                    <div key={o.id} className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs ${isSel ? 'border-blue-300 bg-blue-50 dark:border-blue-500/50 dark:bg-blue-500/15' : 'border-slate-200 bg-white'}`}>
                      <button type="button" onClick={() => onSelectObjects?.([o.id])} className="flex-1 truncate text-left font-medium text-slate-700 hover:text-slate-900">
                        {o.text || o.type}
                      </button>
                      <button type="button" title={o.hidden ? 'Show' : 'Hide'} onClick={() => onHideObject(o.id, !o.hidden)} className="text-slate-400 hover:text-slate-700">
                        {o.hidden ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                      <button type="button" title={o.locked ? 'Unlock' : 'Lock'} onClick={() => onLockObject(o.id, !o.locked)} className={o.locked ? 'text-amber-500' : 'text-slate-400 hover:text-slate-700'}>
                        <Lock size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
      <div className="flex-1">
      {nothingSelected && (
        <>
          <RoadmapPanel
            roadmapName={roadmapName}
            roadmapDescription={roadmapDescription}
            onRoadmapMeta={onRoadmapMeta}
            gridEnabled={gridEnabled}
            snapEnabled={snapEnabled}
            onGridToggle={onGridToggle}
            onSnapToggle={onSnapToggle}
            zoom={zoom}
            onZoomIn={onZoomIn}
            onZoomOut={onZoomOut}
            onZoomToFit={onZoomToFit}
          />
          <EmptyHint />
        </>
      )}

      {single?.type === 'task' && (
        <TaskElitePanel
          obj={single}
          onUpdateObject={onUpdateObject}
          onDeleteObject={onDeleteObject}
          onDuplicateObject={onDuplicateObject}
          onConvertToTask={onConvertToTask}
          projectMembers={projectMembers}
          onOpenTask={onOpenTask}
          onLinkTask={onLinkTask}
          updateLive={updateLive}
          updateStyle={updateStyle}
        />
      )}

      {single && ['phase', 'header', 'metric', 'progress', 'team', 'person', 'release', 'milestone', 'date', 'project', 'goal'].includes(single.type) && (
        <KlyroObjectPanel obj={single} onUpdateObject={onUpdateObject} updateLive={updateLive} updateStyle={updateStyle} projectMembers={projectMembers} onOpenTask={onOpenTask} />
      )}

      {onlyObjects && selectedObjects.length === 1 && single && single.type !== 'task' && !['phase', 'header', 'metric', 'progress', 'team', 'person', 'release', 'milestone', 'date', 'project', 'goal'].includes(single.type) && (
        <SingleObjectPanel
          obj={selectedObjects[0]}
          onUpdateObject={onUpdateObject}
          onDeleteObject={onDeleteObject}
          onDuplicateObject={onDuplicateObject}
          onBringForward={onBringForward}
          onSendBackward={onSendBackward}
          onBringToFront={onBringToFront}
          onSendToBack={onSendToBack}
          onLockObject={onLockObject}
          onHideObject={onHideObject}
          onConvertToTask={onConvertToTask}
        />
      )}

      {single && (single.type === 'task' || ['phase', 'header', 'metric', 'progress', 'team', 'person', 'release', 'milestone', 'date', 'project', 'goal'].includes(single.type)) && (
        <div className="border-t border-slate-100">
          <SectionHeader title="Geometry & Layer" />
          <div className="px-4 py-3 space-y-2">
            <PositionSizeSection obj={single} onUpdateObject={onUpdateObject} />
            <LayerSection
              obj={single}
              onBringForward={onBringForward}
              onSendBackward={onSendBackward}
              onBringToFront={onBringToFront}
              onSendToBack={onSendToBack}
              onLockObject={onLockObject}
              onHideObject={onHideObject}
            />
          </div>
        </div>
      )}

      {onlyObjects && selectedObjects.length > 1 && (
        <MultiObjectPanel
          count={selectedObjects.length}
          onAlignSelected={onAlignSelected}
          onDistributeSelected={onDistributeSelected}
          onDeleteAll={handleDeleteAllObjects}
        />
      )}

      {onlyConnections && selectedConnections.length === 1 && (
        <ConnectionPanel
          conn={selectedConnections[0]}
          onUpdateConnection={onUpdateConnection}
          onDeleteConnection={onDeleteConnection}
        />
      )}

      {onlyConnections && selectedConnections.length > 1 && (
        <MultiConnectionPanel
          connections={selectedConnections}
          onUpdateConnection={onUpdateConnection}
          onDeleteConnection={onDeleteConnection}
        />
      )}

      {mixed && (
        <MixedSelectionPanel
          objectCount={selectedObjects.length}
          connectionCount={selectedConnections.length}
          onDeleteAll={handleDeleteAllMixed}
        />
      )}
      </div>
      )}
    </aside>
  );
}

function layerGroupFor(type: string): string {
  if (type === 'header') return 'Header';
  if (type === 'milestone' || type === 'release' || type === 'date') return 'Milestones';
  if (type === 'phase' || type === 'section' || type === 'frame') return 'Phases';
  if (type === 'task') return 'Tasks';
  if (type === 'metric' || type === 'progress') return 'Metrics';
  if (type === 'team' || type === 'person') return 'Team';
  if (type === 'project' || type === 'goal') return 'Planning';
  return 'Shapes & Content';
}
