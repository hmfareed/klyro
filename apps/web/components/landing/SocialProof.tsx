import React from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { Container } from './Container';
import { SarahAvatar, AhmedAvatar, EmilyAvatar } from './Avatars';
import { NovaTechLogo, PixelForgeLogo, SkyLabsLogo } from './BrandLogos';

/*
 * Section 3 — Social Proof & Testimonials (Source of Truth: Main landing page.jpg)
 * Left column: REAL IMPACT, headline, stats, pill CTA button.
 * Right column: 3 Testimonial cards with real quotes, user info, brand logos, and carousel controls.
 */

const TESTIMONIALS = [
  {
    quote:
      'Klyro has completely changed how our team works. Everything we need is in one place, and the integrations are seamless.',
    name: 'Sarah Johnson',
    role: 'Head of Engineering, NovaTech',
    avatar: SarahAvatar,
    logo: NovaTechLogo,
  },
  {
    quote:
      'The best part is how it connects our development, design, and product teams. We move faster and stay aligned.',
    name: 'Ahmed Hassani',
    role: 'CTO, PixelForge',
    avatar: AhmedAvatar,
    logo: PixelForgeLogo,
  },
  {
    quote:
      'Klyro gives us the visibility we need across all our projects. The AI assistant is a game-changer for our team.',
    name: 'Emily Carter',
    role: 'Product Manager, SkyLabs',
    avatar: EmilyAvatar,
    logo: SkyLabsLogo,
  },
];

const STATS = [
  { value: '10K+', label: 'Active Teams' },
  { value: '1M+', label: 'Tasks Completed' },
  { value: '99.9%', label: 'System Uptime' },
  { value: '4.8/5', label: 'Customer Rating' },
];

export function SocialProof() {
  return (
    <section className="bg-white border-t border-[#EDF1F7]" aria-labelledby="social-heading">
      <Container>
        <div className="py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 xl:gap-12 items-start">
            
            {/* Left Column: Heading & Impact Stats (~35%) */}
            <div className="lg:col-span-4 xl:col-span-4">
              <p className="text-[12px] font-bold uppercase tracking-[0.15em] text-[#2563EB]">
                Real Impact
              </p>
              <h2
                id="social-heading"
                className="mt-2.5 text-[32px] sm:text-[38px] font-extrabold text-[#0B1730] leading-[1.1] tracking-[-0.04em]"
              >
                Teams choose Klyro
                <br />
                for a reason
              </h2>
              <p className="mt-3.5 text-[14.5px] leading-[1.65] text-[#64748B]">
                Join thousands of developers and product teams building better, faster, together.
              </p>

              {/* 4 Metrics */}
              <div className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4">
                {STATS.map((s) => (
                  <div key={s.label}>
                    <div className="text-[26px] sm:text-[30px] font-extrabold text-[#0B1730] tracking-tight leading-none">
                      {s.value}
                    </div>
                    <div className="mt-1 text-[11.5px] font-medium text-[#718096]">
                      {s.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* View customer stories pill CTA */}
              <div className="mt-7">
                <Link
                  href="#testimonials"
                  className="inline-flex items-center gap-2 h-[44px] px-6 rounded-full border border-[#DFE5EE] bg-white text-[13.5px] font-semibold text-[#26354D] hover:bg-[#F8FAFC] transition shadow-sm"
                >
                  View customer stories <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Right Column: 3 Testimonial Cards & Carousel (~65%) */}
            <div className="lg:col-span-8 xl:col-span-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {TESTIMONIALS.map((t) => {
                  const AvatarComp = t.avatar;
                  const LogoComp = t.logo;
                  return (
                    <div
                      key={t.name}
                      className="rounded-[16px] border border-[#E5EAF2] bg-white p-5 flex flex-col justify-between shadow-[0_4px_12px_rgba(15,23,42,0.03)] hover:border-[#CBD5E1] transition duration-200"
                    >
                      <div>
                        <p className="text-[13.5px] leading-[1.65] text-[#26354D]">
                          &ldquo;{t.quote}&rdquo;
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#EDF1F7]">
                        <div className="flex items-center gap-2.5">
                          <AvatarComp size={34} />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-bold text-[#0B1730] truncate">
                              {t.name}
                            </div>
                            <div className="text-[10.5px] text-[#718096] truncate">
                              {t.role}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3.5 pt-3 border-t border-[#F1F5F9]">
                          <LogoComp className="opacity-90" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Carousel controls */}
              <div className="mt-7 flex items-center justify-center gap-3" aria-label="Testimonial navigation">
                <button
                  type="button"
                  aria-label="Previous testimonial"
                  className="w-7 h-7 rounded-full border border-[#E5EAF2] bg-white flex items-center justify-center text-[#64748B] hover:text-[#2563EB] hover:border-[#CBD5E1] transition"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]" />
                </div>
                <button
                  type="button"
                  aria-label="Next testimonial"
                  className="w-7 h-7 rounded-full border border-[#E5EAF2] bg-white flex items-center justify-center text-[#64748B] hover:text-[#2563EB] hover:border-[#CBD5E1] transition"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

          </div>
        </div>
      </Container>
    </section>
  );
}
