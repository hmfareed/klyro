import React from 'react';
import { Database } from 'lucide-react';
import {
  SiCplusplus,
  SiSharp,
  SiDocker,
  SiExpress,
  SiGo,
  SiGraphql,
  SiJavascript,
  SiKotlin,
  SiMongodb,
  SiNextdotjs,
  SiNodedotjs,
  SiOpenjdk,
  SiPhp,
  SiPostgresql,
  SiPython,
  SiReact,
  SiRedis,
  SiRuby,
  SiRust,
  SiSwift,
  SiTailwindcss,
  SiTypescript,
  SiVuedotjs,
} from 'react-icons/si';

export interface TechnologyMeta {
  name: string;
  color: string;
  bg: string;
  initials: string;
}

/** Canonical 24-preset list matching the design exactly. */
export const TECH_PRESETS: TechnologyMeta[] = [
  { name: 'TypeScript', color: '#3178C6', bg: '#EFF6FF', initials: 'TS' },
  { name: 'JavaScript', color: '#B8860B', bg: '#FEFCE8', initials: 'JS' },
  { name: 'Python', color: '#3776AB', bg: '#EFF6FF', initials: 'Py' },
  { name: 'Rust', color: '#CE422B', bg: '#FEF2F2', initials: 'Rs' },
  { name: 'Go', color: '#00ADD8', bg: '#F0FDFF', initials: 'Go' },
  { name: 'C++', color: '#00599C', bg: '#EFF6FF', initials: 'C+' },
  { name: 'Java', color: '#EA580C', bg: '#FFF7ED', initials: 'Jv' },
  { name: 'C#', color: '#68217A', bg: '#FAF5FF', initials: 'C#' },
  { name: 'Swift', color: '#FA7343', bg: '#FFF7ED', initials: 'Sw' },
  { name: 'Kotlin', color: '#7F52FF', bg: '#FAF5FF', initials: 'Kt' },
  { name: 'PHP', color: '#777BB4', bg: '#F5F3FF', initials: 'PHP' },
  { name: 'Ruby', color: '#CC342D', bg: '#FEF2F2', initials: 'Rb' },
  { name: 'SQL', color: '#336791', bg: '#EFF6FF', initials: 'SQL' },
  { name: 'React', color: '#0891B2', bg: '#F0FDFF', initials: 'Re' },
  { name: 'Next.js', color: '#000000', bg: '#F1F5F9', initials: 'N' },
  { name: 'Node.js', color: '#339933', bg: '#F0FDF4', initials: 'No' },
  { name: 'Vue.js', color: '#4FC08D', bg: '#F0FDF4', initials: 'Vu' },
  { name: 'Tailwind CSS', color: '#06B6D4', bg: '#F0FDFF', initials: 'TW' },
  { name: 'Docker', color: '#2496ED', bg: '#EFF6FF', initials: 'Dk' },
  { name: 'PostgreSQL', color: '#336791', bg: '#EFF6FF', initials: 'PG' },
  { name: 'MongoDB', color: '#47A248', bg: '#F0FDF4', initials: 'Mg' },
  { name: 'Redis', color: '#DC382D', bg: '#FEF2F2', initials: 'Rd' },
  { name: 'GraphQL', color: '#E10098', bg: '#FDF2F8', initials: 'GQ' },
  { name: 'Express.js', color: '#000000', bg: '#F1F5F9', initials: 'Ex' },
];

export const PRESET_NAMES = TECH_PRESETS.map((t) => t.name);

const BRAND_ICONS: Record<string, React.ComponentType<{ size?: number | string; color?: string; className?: string }>> = {
  typescript: SiTypescript,
  javascript: SiJavascript,
  python: SiPython,
  rust: SiRust,
  go: SiGo,
  'c++': SiCplusplus,
  java: SiOpenjdk,
  'c#': SiSharp,
  swift: SiSwift,
  kotlin: SiKotlin,
  php: SiPhp,
  ruby: SiRuby,
  react: SiReact,
  'next.js': SiNextdotjs,
  'node.js': SiNodedotjs,
  'vue.js': SiVuedotjs,
  'tailwind css': SiTailwindcss,
  docker: SiDocker,
  postgresql: SiPostgresql,
  mongodb: SiMongodb,
  redis: SiRedis,
  graphql: SiGraphql,
  'express.js': SiExpress,
  express: SiExpress,
};

export function getTechnologyMeta(name: string): TechnologyMeta | undefined {
  const key = name.trim().toLowerCase();
  return TECH_PRESETS.find((t) => t.name.toLowerCase() === key);
}

/**
 * Official brand glyph for a technology (Simple Icons), falling back to a
 * generic database glyph for SQL and initials for custom tools.
 */
export function TechnologyGlyph({ name, size = 16 }: { name: string; size?: number }) {
  const meta = getTechnologyMeta(name);
  const key = name.trim().toLowerCase();
  if (key === 'sql') {
    return <Database size={size} style={{ color: meta?.color || '#336791' }} />;
  }
  const Icon = BRAND_ICONS[key];
  if (Icon) {
    return <Icon size={size} color={meta?.color} />;
  }
  return (
    <span
      className="flex items-center justify-center font-bold"
      style={{ fontSize: Math.max(8, size - 7), color: '#475569' }}
    >
      {name
        .trim()
        .split(/[\s.]+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()}
    </span>
  );
}

/**
 * Tinted icon tile used inside chips, lists, and the preview panel.
 */
export function TechnologyIcon({
  technology,
  size = 15,
  tileSize = 20,
}: {
  technology: TechnologyMeta | string;
  size?: number;
  tileSize?: number;
}) {
  const name = typeof technology === 'string' ? technology : technology.name;
  const meta = typeof technology === 'string' ? getTechnologyMeta(technology) : technology;
  return (
    <span
      className="rounded-md flex items-center justify-center shrink-0"
      style={{
        width: tileSize,
        height: tileSize,
        background: meta?.bg || '#F1F5F9',
      }}
      aria-hidden
    >
      <TechnologyGlyph name={name} size={size} />
    </span>
  );
}
