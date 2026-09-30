'use client';

import React, { useEffect } from 'react';
import { Navbar } from '@/components/landing/Navbar';
import { Hero } from '@/components/landing/Hero';
import { FeaturesSection } from '@/components/landing/FeaturesSection';
import { SocialProof } from '@/components/landing/SocialProof';
import { FinalCTA } from '@/components/landing/FinalCTA';
import { Footer } from '@/components/landing/Footer';

/**
 * KLYRO LANDING PAGE — MASTER DESIGN SPECIFICATION
 * Visual Source of Truth: Main landing page.jpg
 *
 * Sequence:
 * 1. Navbar: Pure white, 88px, crisp logo, navy links, blue primary action.
 * 2. Hero: 2-column layout with H1, headline gradient on "Ship Faster." only,
 *    and real Klyro enterprise dashboard UI (Projects, Tasks, Meetings, Activity).
 * 3. Section 2 — Built for Modern Teams: 6 Feature Cards on left + 3x3 Integration Showcase on right.
 * 4. Section 3 — Real Impact: Metrics (10K+, 1M+, 99.9%, 4.8/5) on left + 3 Testimonials with brand marks on right.
 * 5. Section 4 — Final CTA: Light blue banner card with diagonal ribbon graphics.
 * 6. Section 5 — Footer: Official Klyro logo, "Plan • Collaborate • Build", 3 columns, socials, and copyright.
 */
export default function LandingPage() {
  useEffect(() => {
    // Landing page is strictly light mode only
    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = 'light';

    return () => {
      // Re-apply stored theme when leaving the landing page
      try {
        const stored = localStorage.getItem('klyro-theme') || 'system';
        const isDark =
          stored === 'dark' ||
          (stored === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.classList.toggle('dark', isDark);
        document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
      } catch {
        // ignore
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-white text-ink-primary antialiased selection:bg-primary-border selection:text-primary">
      <Navbar />
      <main>
        <Hero />
        <FeaturesSection />
        <SocialProof />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
