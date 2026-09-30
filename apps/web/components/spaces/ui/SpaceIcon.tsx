'use client';

import React from 'react';
import {
  Rocket,
  Code2,
  Palette,
  Layers,
  Megaphone,
  Shield,
  Target,
  Compass,
  FolderKanban,
  Wrench,
  FlaskConical,
  Boxes,
  LifeBuoy,
  Briefcase,
  Globe,
  GraduationCap,
  Cpu,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Curated space icon registry. Mirrors the model in components/teams/TeamIcon.tsx
 * but is kept separate so the two vocabularies can diverge without a cross-feature
 * refactor. `SPACE_ICON_KEYS` is the validation list the create dialog offers.
 */
const ICONS: Record<string, LucideIcon> = {
  rocket: Rocket,
  code: Code2,
  palette: Palette,
  layers: Layers,
  megaphone: Megaphone,
  shield: Shield,
  target: Target,
  compass: Compass,
  folder: FolderKanban,
  wrench: Wrench,
  flask: FlaskConical,
  boxes: Boxes,
  support: LifeBuoy,
  briefcase: Briefcase,
  globe: Globe,
  school: GraduationCap,
  cpu: Cpu,
};

export const SPACE_ICON_KEYS = Object.keys(ICONS);

export const SPACE_COLORS = [
  '#2563EB',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#0891B2',
];

export const DEFAULT_SPACE_COLOR = SPACE_COLORS[0]!;

export function SpaceGlyph({
  icon,
  className,
}: {
  icon?: string | null;
  className?: string;
}) {
  const Cmp = (icon && ICONS[icon]) || FolderKanban;
  return <Cmp className={className} aria-hidden />;
}

const TILE_SIZES = {
  xs: 'h-5 w-5 rounded-md text-[10px]',
  sm: 'h-7 w-7 rounded-lg text-[13px]',
  md: 'h-9 w-9 rounded-xl text-base',
  lg: 'h-11 w-11 rounded-xl text-lg',
  xl: 'h-14 w-14 rounded-2xl text-2xl',
} as const;

/**
 * The colored rounded tile used for a space's identity. Rendered from the
 * space's stored `icon` + `color`, never from a typed-in label.
 */
export function SpaceIcon({
  space,
  size = 'md',
  className,
}: {
  space: { name?: string | null; icon?: string | null; color?: string | null } | null | undefined;
  size?: keyof typeof TILE_SIZES;
  className?: string;
}) {
  const name = space?.name?.trim() || 'Space';
  const letter = (name[0] ?? 'S').toUpperCase();
  const hasGlyph = Boolean(space?.icon && ICONS[space.icon]);

  return (
    <span
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center font-bold text-white shadow-sm',
        TILE_SIZES[size],
        className,
      )}
      style={{ backgroundColor: space?.color || DEFAULT_SPACE_COLOR }}
      aria-hidden
    >
      {hasGlyph ? (
        <SpaceGlyph icon={space?.icon} className="h-1/2 w-1/2" />
      ) : (
        <span className="leading-none">{letter}</span>
      )}
    </span>
  );
}
