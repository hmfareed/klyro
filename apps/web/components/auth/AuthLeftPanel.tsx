'use client';

import React from 'react';
import { Logo } from '@/components/Logo';
import { ArrowRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface AuthFeature {
  icon: LucideIcon;
  title: string;
  desc: string;
}

interface AuthLeftPanelProps {
  headline: React.ReactNode;
  subtext: string;
  features: AuthFeature[];
}

// ─── Particle keyframe CSS ────────────────────────────────────────────────────
// Three distinct drift paths so particles feel organic, not uniform
const PARTICLE_CSS = `
  @keyframes p-float-a {
    0%   { transform: translate(0px, 0px) scale(1);        opacity: 0.35; }
    25%  { transform: translate(8px, -14px) scale(1.15);   opacity: 0.75; }
    50%  { transform: translate(-5px, -9px) scale(0.9);    opacity: 0.45; }
    75%  { transform: translate(10px, -22px) scale(1.2);   opacity: 0.85; }
    100% { transform: translate(0px, 0px) scale(1);        opacity: 0.35; }
  }
  @keyframes p-float-b {
    0%   { transform: translate(0px, 0px) scale(1);         opacity: 0.4;  }
    33%  { transform: translate(-10px, -18px) scale(1.1);   opacity: 0.8;  }
    66%  { transform: translate(6px, -12px) scale(0.95);    opacity: 0.5;  }
    100% { transform: translate(0px, 0px) scale(1);         opacity: 0.4;  }
  }
  @keyframes p-float-c {
    0%   { transform: translate(0px, 0px) scale(1);          opacity: 0.3;  }
    20%  { transform: translate(12px, -8px) scale(1.05);     opacity: 0.65; }
    40%  { transform: translate(4px, -20px) scale(1.2);      opacity: 0.9;  }
    60%  { transform: translate(-8px, -15px) scale(0.9);     opacity: 0.55; }
    80%  { transform: translate(6px, -5px) scale(1.1);       opacity: 0.7;  }
    100% { transform: translate(0px, 0px) scale(1);          opacity: 0.3;  }
  }
`;

const ANIMS = ['p-float-a', 'p-float-b', 'p-float-c'] as const;

// ─── Particle data ────────────────────────────────────────────────────────────
// Hardcoded (no Math.random) to avoid SSR/hydration mismatch.
// s = size (px), c = color hex, dur = duration (s), del = delay (s, negative = pre-started)
const PARTICLES: Array<{
  id: number; x: number; y: number; s: number;
  c: string; dur: number; del: number;
}> = [
  // ── top strip ──────────────────────────────────────────────────────────────
  { id: 0,  x: 6,  y: 4,  s: 2.5, c: '#FF3366', dur: 13, del: -2  },
  { id: 1,  x: 24, y: 2,  s: 2,   c: '#8B5CF6', dur: 15, del: -9  },
  { id: 2,  x: 42, y: 6,  s: 3.5, c: '#FF4477', dur: 10, del: -5  },
  { id: 3,  x: 63, y: 3,  s: 1.5, c: '#9333EA', dur: 17, del: -13 },
  { id: 4,  x: 81, y: 5,  s: 3,   c: '#EF4444', dur: 12, del: -7  },
  { id: 5,  x: 94, y: 8,  s: 2,   c: '#7C3AED', dur: 14, del: -3  },
  // ── upper area ─────────────────────────────────────────────────────────────
  { id: 6,  x: 14, y: 17, s: 3,   c: '#FF2244', dur: 11, del: -1  },
  { id: 7,  x: 35, y: 14, s: 1.5, c: '#A855F7', dur: 16, del: -10 },
  { id: 8,  x: 52, y: 19, s: 2.5, c: '#FF3B5C', dur: 9,  del: -6  },
  { id: 9,  x: 73, y: 12, s: 3.5, c: '#6D28D9', dur: 14, del: -4  },
  { id: 10, x: 88, y: 22, s: 2,   c: '#FF4466', dur: 18, del: -12 },
  // ── upper-mid ──────────────────────────────────────────────────────────────
  { id: 11, x: 4,  y: 31, s: 2,   c: '#DC2626', dur: 13, del: -8  },
  { id: 12, x: 22, y: 36, s: 3,   c: '#8B5CF6', dur: 11, del: -2  },
  { id: 13, x: 47, y: 28, s: 1.5, c: '#FF3366', dur: 15, del: -11 },
  { id: 14, x: 66, y: 34, s: 2.5, c: '#9333EA', dur: 10, del: -5  },
  { id: 15, x: 84, y: 29, s: 3.5, c: '#EF4444', dur: 17, del: -14 },
  { id: 16, x: 96, y: 38, s: 2,   c: '#7C3AED', dur: 12, del: -3  },
  // ── mid ────────────────────────────────────────────────────────────────────
  { id: 17, x: 11, y: 48, s: 3,   c: '#FF4477', dur: 9,  del: -7  },
  { id: 18, x: 29, y: 53, s: 2,   c: '#6D28D9', dur: 16, del: -1  },
  { id: 19, x: 56, y: 44, s: 2.5, c: '#FF2255', dur: 13, del: -9  },
  { id: 20, x: 75, y: 51, s: 1.5, c: '#A855F7', dur: 11, del: -6  },
  { id: 21, x: 91, y: 47, s: 3,   c: '#FF3B5C', dur: 18, del: -13 },
  // ── lower-mid ──────────────────────────────────────────────────────────────
  { id: 22, x: 8,  y: 63, s: 1.5, c: '#8B5CF6', dur: 14, del: -4  },
  { id: 23, x: 33, y: 67, s: 3.5, c: '#FF3366', dur: 10, del: -10 },
  { id: 24, x: 51, y: 61, s: 2,   c: '#9333EA', dur: 17, del: -2  },
  { id: 25, x: 69, y: 68, s: 2.5, c: '#EF4444', dur: 12, del: -8  },
  { id: 26, x: 87, y: 62, s: 3,   c: '#7C3AED', dur: 15, del: -5  },
  // ── lower area ─────────────────────────────────────────────────────────────
  { id: 27, x: 17, y: 76, s: 2,   c: '#DC2626', dur: 11, del: -11 },
  { id: 28, x: 39, y: 81, s: 3,   c: '#8B5CF6', dur: 13, del: -3  },
  { id: 29, x: 58, y: 79, s: 1.5, c: '#FF4466', dur: 16, del: -7  },
  { id: 30, x: 77, y: 83, s: 2.5, c: '#6D28D9', dur: 9,  del: -14 },
  { id: 31, x: 93, y: 76, s: 3.5, c: '#FF2244', dur: 18, del: -1  },
  // ── bottom strip ───────────────────────────────────────────────────────────
  { id: 32, x: 3,  y: 91, s: 2,   c: '#9333EA', dur: 14, del: -6  },
  { id: 33, x: 21, y: 94, s: 3,   c: '#FF3B5C', dur: 12, del: -9  },
  { id: 34, x: 44, y: 89, s: 1.5, c: '#A855F7', dur: 10, del: -4  },
  { id: 35, x: 62, y: 96, s: 2.5, c: '#EF4444', dur: 17, del: -12 },
  { id: 36, x: 80, y: 92, s: 3,   c: '#7C3AED', dur: 15, del: -2  },
  { id: 37, x: 97, y: 88, s: 2,   c: '#FF4477', dur: 11, del: -8  },
];

// ─── Component ───────────────────────────────────────────────────────────────
export function AuthLeftPanel({ headline, subtext, features }: AuthLeftPanelProps) {
  return (
    <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] flex-col justify-between relative overflow-hidden bg-[#080E27] px-10 xl:px-14 py-10">
      {/* Keyframe injection */}
      <style>{PARTICLE_CSS}</style>

      {/* Large blob accents (static, behind particles) */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#2B5BE2] opacity-25 blur-[100px]" />
        <div className="absolute bottom-0 left-0 w-80 h-80 rounded-full bg-[#1E3A8A] opacity-30 blur-[120px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] rounded-full bg-[#1D4ED8] opacity-10 blur-[80px]" />
      </div>

      {/* Glowing particles */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {PARTICLES.map((p) => (
          <div
            key={p.id}
            style={{
              position: 'absolute',
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: p.s,
              height: p.s,
              borderRadius: '50%',
              backgroundColor: p.c,
              // Layered glow: tight inner + diffuse outer
              boxShadow: `0 0 ${p.s * 3}px ${p.s}px ${p.c}99, 0 0 ${p.s * 7}px ${p.s * 2.5}px ${p.c}44`,
              animation: `${ANIMS[p.id % 3]} ${p.dur}s ${p.del}s infinite ease-in-out`,
            }}
          />
        ))}
      </div>

      {/* Logo */}
      <div className="relative z-10">
        <Logo size="md" theme="dark" showTagline={false} />
      </div>

      {/* Hero copy */}
      <div className="relative z-10 flex-1 flex flex-col justify-start pt-10">
        <h1 className="text-4xl xl:text-5xl font-extrabold text-white leading-tight tracking-tight">
          {headline}
        </h1>
        <p className="mt-5 text-slate-300 text-base leading-relaxed max-w-sm">
          {subtext}
        </p>

        {/* Feature cards */}
        <div className="mt-10 space-y-3">
          {features.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="flex items-center gap-4 bg-white/5 border border-white/10 rounded-2xl px-4 py-3.5 backdrop-blur-sm"
            >
              <div className="shrink-0 w-9 h-9 rounded-xl bg-[#2B5BE2]/60 flex items-center justify-center">
                <Icon size={18} className="text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom tagline */}
      <div className="relative z-10 flex items-center gap-2 text-xs text-slate-500 tracking-widest uppercase">
        <span>IDEAS</span>
        <ArrowRight className="w-3 h-3" />
        <span>CODE</span>
        <ArrowRight className="w-3 h-3" />
        <span>IMPACT</span>
      </div>
    </div>
  );
}
