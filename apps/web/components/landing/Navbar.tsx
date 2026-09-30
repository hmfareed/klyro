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

import { useAuth } from '@/lib/auth-context';


const NAV = [
  { label: 'Product', href: '#product', hasMenu: false },
  { label: 'Integrations', href: '#integrations', hasMenu: false },
  { label: 'Solutions', href: '#solutions', hasMenu: true },
  { label: 'Pricing', href: '#pricing', hasMenu: false },
  { label: 'Resources', href: '#resources', hasMenu: true },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const { user, logout } = useAuth();

  React.useEffect(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = 'light';
  }, []);

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-line-soft">
      <Container>
        <div className="flex items-center justify-between h-[60px]">
          {/* Left: Klyro Logo */}
          <Link href="/" aria-label="Klyro home" className="flex items-center shrink-0">
            <Logo size="sm" theme="light" showTagline={false} />
          </Link>

          {/* Center: Main Navigation */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
            {NAV.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="flex items-center gap-1 text-[13.5px] font-medium text-ink-nav hover:text-primary transition-colors duration-150"
              >
                {item.label}
                {item.hasMenu && (
                  <ChevronDown className="w-3 h-3 text-slate-400" strokeWidth={2} aria-hidden="true" />
                )}
              </Link>
            ))}
          </nav>

          {/* Right: Actions */}
          <div className="hidden md:flex items-center gap-4">
            {user ? (
              <div className="flex items-center gap-3 relative">
                <Link
                  href="/workspace"
                  className="inline-flex items-center justify-center gap-1.5 h-[34px] px-4 rounded-full text-xs font-semibold text-white bg-primary hover:bg-primary-hover transition shadow-sm"
                >
                  <span>Open Workspace</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen((v) => !v)}
                    className="flex items-center gap-2 p-1 rounded-full hover:bg-slate-100 transition"
                  >
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        className="w-8 h-8 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center text-xs font-semibold">
                        {user.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </button>

                  {userDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl border border-slate-100 shadow-xl py-2 z-50">
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-xs font-semibold text-slate-900 truncate">{user.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">@{user.username}</p>
                      </div>
                      <Link
                        href="/workspace"
                        onClick={() => setUserDropdownOpen(false)}
                        className="block px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition"
                      >
                        Workspace
                      </Link>
                      <Link
                        href="/profile"
                        onClick={() => setUserDropdownOpen(false)}
                        className="block px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition"
                      >
                        Your Profile
                      </Link>
                      <Link
                        href="/auth/login?switch=true"
                        onClick={() => setUserDropdownOpen(false)}
                        className="block px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition"
                      >
                        Switch Account
                      </Link>
                      <div className="my-1 border-t border-slate-100" />
                      <button
                        type="button"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          logout();
                        }}
                        className="w-full text-left px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 transition font-medium"
                      >
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <Link
                  href="/auth/login"
                  className="text-[13.5px] font-medium text-ink-nav hover:text-primary transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/register"
                  className="inline-flex items-center justify-center gap-1.5 h-[36px] px-5 rounded-full text-[13.5px] font-semibold text-white bg-primary hover:bg-primary-hover shadow-[0_6px_18px_rgba(37,99,235,0.18)] transition-all duration-200"
                >
                  Get Started Free <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border border-line text-ink-nav hover:bg-slate-50"
          >
            {mobileOpen ? <X className="w-5 h-5" strokeWidth={2} /> : <Menu className="w-5 h-5" strokeWidth={2} />}
          </button>
        </div>
      </Container>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-line-soft bg-white shadow-lg">
          <Container>
            <div className="flex flex-col gap-4 py-5">
              {NAV.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between text-left text-[15px] font-medium text-ink-nav py-1"
                >
                  <span>{item.label}</span>
                  {item.hasMenu && <ChevronDown className="w-4 h-4 text-slate-400" />}
                </Link>
              ))}
              <div className="mt-2 flex flex-col gap-3 border-t border-line-soft pt-4">
                {user ? (
                  <>
                    <div className="flex items-center gap-3 py-1">
                      {user.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.name}
                          className="w-9 h-9 rounded-full object-cover border"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center text-xs font-semibold">
                          {user.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="text-xs font-bold text-slate-900">{user.name}</div>
                        <div className="text-[11px] text-slate-500">@{user.username}</div>
                      </div>
                    </div>
                    <Link
                      href="/workspace"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex items-center justify-center h-11 rounded-full bg-primary font-semibold text-white gap-2 shadow-[0_6px_18px_rgba(37,99,235,0.18)]"
                    >
                      Open Workspace <ArrowRight className="w-4 h-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        logout();
                      }}
                      className="text-left font-medium text-rose-600 py-1"
                    >
                      Sign Out
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/auth/login"
                      onClick={() => setMobileOpen(false)}
                      className="text-left font-medium text-ink-nav py-1 w-full"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/auth/register"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex items-center justify-center h-11 rounded-full bg-primary font-semibold text-white gap-2 shadow-[0_6px_18px_rgba(37,99,235,0.18)] w-full"
                    >
                      Get Started Free <ArrowRight className="w-4 h-4" />
                    </Link>
                  </>
                )}
              </div>
            </div>
          </Container>
        </div>
      )}
    </header>
  );
}
