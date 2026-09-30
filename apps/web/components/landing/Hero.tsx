'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Play, Check, Sparkles } from 'lucide-react';
import { Container } from './Container';
import { ProductPreview } from './ProductPreview';
import { useAuth } from '@/lib/auth-context';

/*
 * Hero Section — Exact reproduction of media_1790262529985.png:
 * - Eyebrow pill badge (y ≈ 24px below dashboard top)
 * - "Plan. Collaborate. Build." on line 1 (whitespace-nowrap)
 *   - The left column fits this heading width tightly (w-fit)
 *   - The workspace dashboard preview starts just by the full stop (.) after Build.
 *   - This allows all workspace KPI cards, project tables, and progress bars to expand
 *     freely without being cramped together.
 * - "Ship Faster." on line 2 with brand cyan-blue-purple gradient
 * - 3-line paragraph aligns with top KPI cards
 * - Action buttons align with Project Overview & Today's Tasks headers
 * - Trust indicators with generous gap-x-6, ending cleanly below the headline
 */

export function HeroBadge() {
  return (
    <div className="inline-flex items-center gap-2 h-[30px] px-3.5 rounded-full text-[12px] font-medium bg-primary-soft border border-primary-border text-primary">
      <Sparkles className="w-3.5 h-3.5 text-primary" strokeWidth={2} aria-hidden="true" />
      <span>The all-in-one platform for modern software teams</span>
      <ArrowRight className="w-3.5 h-3.5 text-primary" strokeWidth={2} aria-hidden="true" />
    </div>
  );
}

export function HeroActions() {
  const { user } = useAuth();
  return (
    <div className="flex flex-wrap items-center gap-3.5">
      <Link
        href={user ? '/workspace' : '/auth/register'}
        className="inline-flex w-auto items-center justify-center gap-2 h-[42px] px-6 rounded-full font-semibold text-white text-[13.5px] bg-[#2563EB] hover:bg-[#1D4ED8] shadow-[0_4px_14px_rgba(37,99,235,0.2)] transition-all duration-200 shrink-0"
      >
        <span>{user ? 'Open Workspace' : 'Get Started Free'}</span>
        <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
      </Link>
      <button
        type="button"
        aria-label="Watch demo"
        className="inline-flex w-auto items-center justify-center gap-2.5 h-[42px] px-6 rounded-full font-semibold text-[13.5px] text-ink-nav bg-white hover:bg-surface-sunken border border-line-strong transition-all duration-200 shadow-2xs shrink-0"
      >
        <Play className="w-3.5 h-3.5 text-ink-nav fill-current" strokeWidth={0} aria-hidden="true" />
        <span>Watch Demo</span>
      </button>
    </div>
  );
}

export function TrustIndicators() {
  const items = ['No credit card required', 'Free forever plan', 'Enterprise ready'];
  return (
    <ul
      className="flex flex-wrap items-center gap-x-6 sm:gap-x-7 gap-y-2 text-[12px] font-medium text-ink-secondary"
      aria-label="Trust indicators"
    >
      {items.map((t) => (
        <li key={t} className="flex items-center gap-2 whitespace-nowrap">
          <span className="w-4 h-4 min-w-[16px] min-h-[16px] inline-flex items-center justify-center rounded-full bg-[#10B981] text-white shrink-0">
            <Check className="w-2.5 h-2.5" strokeWidth={3.5} aria-hidden="true" />
          </span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function Hero() {
  return (
    <section className="bg-white" aria-labelledby="hero-heading">
      <Container>
        {/*
          Layout:
          Left column uses lg:w-fit lg:shrink-0 so that its container ends right at the
          full stop (.) after "Plan. Collaborate. Build."
          The workspace preview starts directly by that full stop with a clean gap,
          giving the workspace dashboard maximum width to spread out without cramping.
        */}
        <div className="flex flex-col lg:flex-row items-start gap-7 lg:gap-8 pt-4 lg:pt-6 pb-14 lg:pb-20">
          
          {/* Left Column: Fits the headline width tightly (ends at full stop) */}
          <div className="w-full lg:w-fit lg:shrink-0 animate-hero lg:pt-6">
            <HeroBadge />
            <h1
              id="hero-heading"
              className="mt-4 text-[32px] sm:text-[36px] md:text-[40px] lg:text-[40px] xl:text-[44px] font-extrabold text-ink-primary leading-[1.08] tracking-[-0.035em]"
            >
              <span className="block whitespace-nowrap">Plan. Collaborate. Build.</span>
              <span className="hero-accent block mt-0.5">Ship Faster.</span>
            </h1>

            {/* Paragraph: 13.5px with natural stair-step cascading */}
            <div className="mt-4 max-w-[390px]">
              <p className="text-[13.5px] leading-[1.65] text-ink-secondary">
                <span className="block whitespace-nowrap">
                  Klyro connects your projects, people, code, and tools into one
                </span>
                <span className="block whitespace-nowrap mt-0.5">
                  powerful workspace. No more switching between apps.
                </span>
                <span className="block whitespace-nowrap mt-0.5">
                  Just seamless collaboration and faster delivery.
                </span>
              </p>
            </div>

            {/* Action buttons */}
            <div className="mt-6">
              <HeroActions />
            </div>

            {/* Generously spaced trust indicators */}
            <div className="mt-6">
              <TrustIndicators />
            </div>
          </div>

          {/* Right Column: Starts directly by the full stop and expands to take all remaining width */}
          <div className="w-full lg:flex-1 min-w-0">
            <ProductPreview />
          </div>

        </div>
      </Container>
    </section>
  );
}
