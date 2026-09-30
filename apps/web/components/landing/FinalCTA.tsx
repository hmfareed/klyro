import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Container } from './Container';

/*
 * Section 4 — Final CTA Banner (Source of Truth: Main landing page.jpg)
 * Soft light-blue container card with headline on left, right-side pill CTA button,
 * and subtle diagonal gradient ribbons.
 */

export function FinalCTA() {
  return (
    <section className="bg-white py-14 lg:py-20" aria-labelledby="cta-heading">
      <Container>
        <div className="relative overflow-hidden rounded-[20px] border border-primary-border bg-primary-soft px-8 py-9 lg:px-12 lg:py-11 shadow-sm">
          
          {/* Subtle diagonal gradient ribbons on the right, matching reference image */}
          <div
            className="pointer-events-none absolute right-0 top-0 bottom-0 w-1/2 opacity-35 overflow-hidden hidden sm:block"
            aria-hidden="true"
          >
            <div className="absolute right-[-40px] top-[-80px] w-[340px] h-[340px] rotate-[35deg] flex gap-4">
              <div className="w-16 h-[500px] bg-gradient-to-b from-[#93C5FD] via-[#60A5FA] to-[#818CF8] opacity-60 rounded-full" />
              <div className="w-14 h-[500px] bg-gradient-to-b from-[#60A5FA] via-[#3B82F6] to-[#6366F1] opacity-70 rounded-full mt-10" />
              <div className="w-10 h-[500px] bg-gradient-to-b from-[#3B82F6] via-[#2563EB] to-[#4F46E5] opacity-50 rounded-full mt-20" />
            </div>
          </div>

          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <h2
                id="cta-heading"
                className="text-[24px] sm:text-[28px] lg:text-[30px] font-extrabold text-ink-primary tracking-tight leading-tight"
              >
                Ready to bring your team together?
              </h2>
              <p className="mt-1.5 text-[14.5px] text-ink-secondary leading-relaxed">
                Start your free trial today and experience the future of team collaboration.
              </p>
            </div>

            <Link
              href="/workspace"
              className="inline-flex items-center justify-center gap-2 h-[46px] px-8 rounded-full bg-primary hover:bg-primary-hover text-white text-[14.5px] font-semibold shadow-[0_8px_20px_rgba(37,99,235,0.18)] transition-all shrink-0"
            >
              Get Started Free <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
