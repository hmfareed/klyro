'use client';

import React from 'react';
import {
  Code2,
  Palette,
  Layers,
  Megaphone,
  Shield,
  Rocket,
  Target,
  Compass,
} from 'lucide-react';

/** §14 — preset team icons. No custom image upload in v1. */
const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  code: Code2,
  palette: Palette,
  layers: Layers,
  megaphone: Megaphone,
  shield: Shield,
  rocket: Rocket,
  target: Target,
  compass: Compass,
};

export const TEAM_ICON_KEYS = Object.keys(ICONS);

/** §66 palette, shared by the create-team dialogs. */
export const TEAM_COLORS = ['#2563EB', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#0891B2'];

export function TeamIcon({
  icon,
  color,
  className = 'w-4 h-4',
}: {
  icon?: string;
  color?: string;
  className?: string;
}) {
  const Cmp = (icon && ICONS[icon]) || Code2;
  return <Cmp className={className} style={color ? { color } : undefined} />;
}

/** The rounded tile used on team cards (§67) and the team header. */
export function TeamBadge({
  team,
  size = 'md',
}: {
  team: { name?: string; color?: string; icon?: string } | null | undefined;
  size?: 'sm' | 'md' | 'lg';
}) {
  const cls =
    size === 'lg' ? 'w-12 h-12 rounded-2xl' : size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  const iconCls = size === 'lg' ? 'w-5 h-5' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const initials = (team?.name || 'T').trim().slice(0, 2).toUpperCase();

  return (
    <span
      className={`${cls} flex items-center justify-center flex-shrink-0 text-white`}
      style={{ backgroundColor: team?.color || '#2563EB' }}
      aria-hidden
    >
      {team?.icon && ICONS[team.icon] ? (
        <TeamIcon icon={team.icon} className={iconCls} />
      ) : (
        <span className={size === 'lg' ? 'text-sm font-bold' : 'text-xs font-bold'}>{initials}</span>
      )}
    </span>
  );
}
