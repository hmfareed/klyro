'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown, Menu, X } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Container } from './Container';

/*
 * Header / Navbar (Source of Truth: Main landing page.jpg)
 * Height: 60px, compact, pure white, border-b #edf1f7, pill button on right.
 */

const NAV = [
  { label: 'Product', href: '#product', hasMenu: false },
  { label: 'Integrations', href: '#integrations', hasMenu: false },
  { label: 'Solutions', href: '#solutions', hasMenu: true },
  { label: 'Pricing', href: '#pricing', hasMenu: false },
  { label: 'Resources', href: '#resources', hasMenu: true },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-[#EDF1F7]">
      <Container>
        <div className="flex items-center justify-between h-[60px]">
          {/* Left: Klyro Logo */}
          <Link href="/" aria-label="Klyro home" className="flex items-center shrink-0">
            <Logo size="sm" theme="light" showTagline={false} />
          </Link>

          {/* Center: Main Navigation */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-6">
            {NAV.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="flex items-center gap-1 text-[13.5px] font-medium text-[#26354D] hover:text-[#2563EB] transition-colors duration-150"
              >
                {item.label}
                {item.hasMenu && (
                  <ChevronDown className="w-3 h-3 text-[#64748B]" strokeWidth={2} aria-hidden="true" />
                )}
              </Link>
            ))}
          </nav>

          {/* Right: Actions */}
          <div className="hidden lg:flex items-center gap-6">
            <Link
              href="/workspace"
              className="text-[13.5px] font-medium text-[#26354D] hover:text-[#2563EB] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/workspace"
              className="inline-flex items-center justify-center gap-1.5 h-[36px] px-5 rounded-full text-[13.5px] font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] shadow-[0_6px_18px_rgba(37,99,235,0.18)] transition-all duration-200"
            >
              Get Started Free <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#E5EAF2] text-[#26354D] hover:bg-[#F8FAFC]"
          >
            {mobileOpen ? <X className="w-5 h-5" strokeWidth={2} /> : <Menu className="w-5 h-5" strokeWidth={2} />}
          </button>
        </div>
      </Container>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#EDF1F7] bg-white shadow-lg">
          <Container>
            <div className="flex flex-col gap-4 py-5">
              {NAV.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between text-left text-[15px] font-medium text-[#26354D] py-1"
                >
                  <span>{item.label}</span>
                  {item.hasMenu && <ChevronDown className="w-4 h-4 text-[#94A3B8]" />}
                </Link>
              ))}
              <div className="mt-2 flex flex-col gap-3 border-t border-[#EDF1F7] pt-4">
                <Link
                  href="/workspace"
                  onClick={() => setMobileOpen(false)}
                  className="text-left font-medium text-[#26354D] py-1"
                >
                  Sign In
                </Link>
                <Link
                  href="/workspace"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center h-11 rounded-full bg-[#2563EB] font-semibold text-white gap-2 shadow-[0_6px_18px_rgba(37,99,235,0.18)]"
                >
                  Get Started Free <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </Container>
        </div>
      )}
    </header>
  );
}
