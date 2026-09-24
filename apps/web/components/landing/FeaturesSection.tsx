import React from 'react';
import Link from 'next/link';
import {
  Calendar,
  Code2,
  Users,
  PenLine,
  Sparkles,
  Cloud,
  ArrowRight,
} from 'lucide-react';
import { Container } from './Container';
import {
  GitHubLogo,
  GitLabLogo,
  BitbucketLogo,
  VercelLogo,
  NetlifyLogo,
  CloudflareLogo,
  FigmaLogo,
  SlackLogo,
  TeamsLogo,
} from './IntegrationLogos';

/*
 * Section 2 — Built for Modern Teams (Source of Truth: Main landing page.jpg)
 * 3 KPI feature cards in a row (2 rows = 6 cards) on the left,
 * with the tools showcase in a smaller compact KPI container on the right.
 */

const FEATURES = [
  {
    icon: Calendar,
    title: 'Project Management',
    description: 'Roadmaps, tasks, milestones, calendars and more — all in one place.',
  },
  {
    icon: Code2,
    title: 'Development Integration',
    description: 'Connect your GitHub, GitLab or Bitbucket repos and track real progress.',
  },
  {
    icon: Users,
    title: 'Team Collaboration',
    description: 'Chat, meetings, files and real-time updates keep everyone aligned.',
  },
  {
    icon: PenLine,
    title: 'Design & Documentation',
    description: 'Figma, Notion and Drive integration for a complete project context.',
  },
  {
    icon: Sparkles,
    title: 'Automation & AI',
    description: 'Save time with intelligent automation and AI-powered insights.',
  },
  {
    icon: Cloud,
    title: 'Deployments & Releases',
    description: 'Track deployments, manage releases and monitor production.',
  },
];

const INTEGRATIONS = [
  { name: 'GitHub', logo: GitHubLogo },
  { name: 'GitLab', logo: GitLabLogo },
  { name: 'Bitbucket', logo: BitbucketLogo },
  { name: 'Vercel', logo: VercelLogo },
  { name: 'Netlify', logo: NetlifyLogo },
  { name: 'Cloudflare', logo: CloudflareLogo },
  { name: 'Figma', logo: FigmaLogo },
  { name: 'Slack', logo: SlackLogo },
  { name: 'Microsoft Teams', logo: TeamsLogo },
];

export function FeaturesSection() {
  return (
    <section id="product" className="bg-white border-t border-[#EDF1F7]" aria-labelledby="features-heading">
      <Container>
        <div className="py-16 lg:py-24">
          {/* Header */}
          <div className="max-w-[700px]">
            <p className="text-[12px] font-bold uppercase tracking-[0.15em] text-[#2563EB]">
              Built for modern teams
            </p>
            <h2
              id="features-heading"
              className="mt-2.5 text-[32px] sm:text-[38px] lg:text-[44px] font-extrabold text-[#0B1730] leading-[1.1] tracking-[-0.035em]"
            >
              Everything your team needs,
              <br />
              connected in one place.
            </h2>
            <p className="mt-3.5 text-[15px] leading-[1.65] text-[#64748B]">
              From planning to deployment, Klyro brings together the tools you already use — so you
              can focus on building, not context switching.
            </p>
          </div>

          {/* Grid Layout: 3 feature cards in a row on left + compact tools card on right */}
          <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            
            {/* Left: 6 Feature Cards (3 columns x 2 rows) */}
            <div className="lg:col-span-8 xl:col-span-9 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              {FEATURES.map((feat) => {
                const IconComponent = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="group rounded-[16px] border border-[#E5EAF2] bg-white p-5 flex flex-col justify-between transition duration-200 hover:-translate-y-0.5 hover:border-[#CBD5E1] hover:shadow-[0_8px_20px_rgba(15,23,42,0.04)]"
                  >
                    <div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
                        <IconComponent className="w-4.5 h-4.5" strokeWidth={2} aria-hidden="true" />
                      </div>
                      <h3 className="mt-4 text-[16px] font-bold text-[#0B1730] tracking-tight">
                        {feat.title}
                      </h3>
                      <p className="mt-2 text-[13px] leading-[1.55] text-[#64748B]">
                        {feat.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right: Smaller compact KPI container for integrations */}
            <div className="lg:col-span-4 xl:col-span-3 rounded-[16px] border border-[#E5EAF2] bg-[#F8FAFC] p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-[20px] font-bold text-[#0B1730] leading-[1.25] tracking-tight">
                  Works with the tools
                  <br />
                  you already love
                </h3>
                <p className="mt-2 text-[12.5px] leading-[1.55] text-[#64748B]">
                  Klyro integrates with your existing ecosystem — so you can keep using the tools you
                  trust, while getting more from them.
                </p>

                {/* 3x3 compact tools grid */}
                <div className="mt-5 grid grid-cols-3 gap-2">
                  {INTEGRATIONS.map((tool) => {
                    const LogoComponent = tool.logo;
                    return (
                      <div
                        key={tool.name}
                        className="rounded-[10px] border border-[#E5EAF2] bg-white p-2.5 flex flex-col items-center justify-center text-center gap-1.5 hover:border-[#CBD5E1] hover:shadow-xs transition duration-150"
                      >
                        <div className="h-6 flex items-center justify-center">
                          <LogoComponent className="w-5 h-5 object-contain" />
                        </div>
                        <span className="text-[11px] font-semibold text-[#26354D] leading-tight truncate w-full">
                          {tool.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Link */}
              <div className="mt-5 pt-3 border-t border-[#EDF1F7]">
                <Link
                  href="#integrations"
                  className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition"
                >
                  View all integrations <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

          </div>
        </div>
      </Container>
    </section>
  );
}
