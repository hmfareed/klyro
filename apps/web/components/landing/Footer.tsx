import React from 'react';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { Container } from './Container';

/*
 * Section 5 — Footer (Source of Truth: Main landing page.jpg)
 * 4 Columns: Klyro Logo & Tagline, Product, Company, Resources.
 * Bottom: Social icons and © 2025 Klyro. All rights reserved.
 */

function XIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-label="X (Twitter)">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function LinkedInIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-label="LinkedIn">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9h2.8v8.37h-2.8v-8.37M7.86 6.32a1.64 1.64 0 1 0 1.64 1.64c0-.9-.74-1.64-1.64-1.64z" />
    </svg>
  );
}

function YouTubeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-label="YouTube">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

function GitHubIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-label="GitHub">
      <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z" />
    </svg>
  );
}

export function Footer() {
  return (
    <footer id="resources" className="border-t border-[#EDF1F7] bg-white">
      <Container>
        <div className="pt-16 pb-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
            
            {/* Column 1: Brand & Tagline (~35%) */}
            <div className="lg:col-span-4">
              <Link href="/" aria-label="Klyro home" className="inline-block">
                <Logo size="md" theme="light" showTagline={false} />
              </Link>
              <p className="mt-3 text-[13px] text-[#718096]">
                Code • Collaborate • Build
              </p>
            </div>

            {/* Column 2: Product */}
            <div className="lg:col-span-2">
              <h3 className="text-[13px] font-bold text-[#0B1730]">Product</h3>
              <ul className="mt-4 space-y-2.5">
                {['Features', 'Integrations', 'Pricing', 'Roadmap'].map((link) => (
                  <li key={link}>
                    <Link
                      href="#"
                      className="text-[13px] text-[#64748B] hover:text-[#2563EB] transition-colors"
                    >
                      {link}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 3: Company */}
            <div className="lg:col-span-2">
              <h3 className="text-[13px] font-bold text-[#0B1730]">Company</h3>
              <ul className="mt-4 space-y-2.5">
                {['About Us', 'Blog', 'Careers', 'Contact'].map((link) => (
                  <li key={link}>
                    <Link
                      href="#"
                      className="text-[13px] text-[#64748B] hover:text-[#2563EB] transition-colors"
                    >
                      {link}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 4: Resources */}
            <div className="lg:col-span-4 flex flex-col justify-between">
              <div>
                <h3 className="text-[13px] font-bold text-[#0B1730]">Resources</h3>
                <ul className="mt-4 space-y-2.5">
                  {['Documentation', 'Help Center', 'Community', 'Status'].map((link) => (
                    <li key={link}>
                      <Link
                        href="#"
                        className="text-[13px] text-[#64748B] hover:text-[#2563EB] transition-colors"
                      >
                        {link}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Social icons on bottom right */}
              <div className="mt-8 flex items-center gap-4 text-[#64748B]">
                <Link
                  href="#"
                  aria-label="Klyro on X"
                  className="hover:text-[#0B1730] transition-colors"
                >
                  <XIcon />
                </Link>
                <Link
                  href="#"
                  aria-label="Klyro on LinkedIn"
                  className="hover:text-[#0077B5] transition-colors"
                >
                  <LinkedInIcon />
                </Link>
                <Link
                  href="#"
                  aria-label="Klyro on YouTube"
                  className="hover:text-[#FF0000] transition-colors"
                >
                  <YouTubeIcon />
                </Link>
                <Link
                  href="#"
                  aria-label="Klyro on GitHub"
                  className="hover:text-[#0B1730] transition-colors"
                >
                  <GitHubIcon />
                </Link>
              </div>
            </div>

          </div>

          {/* Bottom copyright line */}
          <div className="mt-14 pt-6 border-t border-[#EDF1F7] flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-[#94A3B8]">
            <p>© 2025 Klyro. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link href="#" className="hover:text-[#2563EB] transition-colors">Privacy</Link>
              <Link href="#" className="hover:text-[#2563EB] transition-colors">Terms</Link>
              <Link href="#" className="hover:text-[#2563EB] transition-colors">Security</Link>
            </div>
          </div>
        </div>
      </Container>
    </footer>
  );
}
