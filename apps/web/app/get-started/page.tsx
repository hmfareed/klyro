'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  User,
  Users,
  Check,
  CalendarDays,
  FolderKanban,
  Files,
  LayoutDashboard,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/lib/auth-context';
import { persistWorkspaceMode, type WorkspaceMode } from '@/components/onboarding/workspaceMode';

const SETUP_STEPS = ['Choose', 'Setup', 'Customize', 'Launch'];

function Stepper() {
  return (
    <ol className="flex items-start" aria-label="Setup progress">
      {SETUP_STEPS.map((label, i) => {
        const active = i === 0;
        return (
          <li key={label} className="flex items-start">
            <div className="flex flex-col items-center gap-0.5">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border transition ${
                  active
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                {i + 1}
              </span>
              <span
                className={`text-[10px] font-medium ${active ? 'text-[#2563EB]' : 'text-slate-400'}`}
              >
                {label}
              </span>
            </div>
            {i < SETUP_STEPS.length - 1 && (
              <span className="w-6 sm:w-10 h-px bg-slate-200 mt-2.5 mx-1" aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function CheckItem({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <li className="flex items-center gap-2">
      <span className="w-4 h-4 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
        <Check className="w-2.5 h-2.5 stroke-[3]" />
      </span>
      <span className={`text-xs font-medium ${dark ? 'text-slate-200' : 'text-slate-700'}`}>
        {children}
      </span>
    </li>
  );
}

/** Light card illustration: floating task card with icon chips. */
function PersonalIllustration() {
  return (
    <div className="relative w-full h-32 select-none" aria-hidden="true">
      {/* soft blob */}
      <div className="absolute inset-x-6 top-2 bottom-0 rounded-full bg-[#EAF1FE]" />
      {/* task card */}
      <div className="absolute left-1/2 -translate-x-1/2 top-5 w-40 bg-white rounded-xl shadow-[0_12px_32px_rgba(37,99,235,0.14)] border border-slate-100 p-2.5 rotate-[-4deg]">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-gradient-to-br from-sky-300 to-blue-500 flex items-center justify-center text-white text-[9px] font-bold">
            A
          </span>
          <div className="flex-1 space-y-1">
            <div className="h-1.5 rounded bg-slate-200 w-full" />
            <div className="h-1.5 rounded bg-slate-100 w-2/3" />
          </div>
        </div>
        <div className="mt-2 space-y-1.5">
          <div className="h-1.5 rounded bg-slate-100 w-full" />
          <div className="h-1.5 rounded bg-slate-100 w-5/6" />
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full border border-slate-200" />
          <div className="h-1.5 rounded bg-slate-100 w-16" />
        </div>
      </div>
      {/* floating chips */}
      <span className="absolute top-2 right-3 w-8 h-8 rounded-lg bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] text-white flex items-center justify-center shadow-lg rotate-6">
        <CalendarDays className="w-3.5 h-3.5" />
      </span>
      <span className="absolute top-[60px] -right-1 w-8 h-8 rounded-lg bg-gradient-to-br from-[#A855F7] to-[#7C3AED] text-white flex items-center justify-center shadow-lg -rotate-6">
        <FolderKanban className="w-3.5 h-3.5" />
      </span>
      <span className="absolute bottom-1 right-7 w-9 h-9 rounded-lg bg-gradient-to-br from-[#34D399] to-[#059669] text-white flex items-center justify-center shadow-lg rotate-3">
        <Check className="w-4 h-4 stroke-[3]" />
      </span>
    </div>
  );
}

/** Dark card illustration: team card with avatars and icon chips. */
function TeamIllustration() {
  const members = [
    { initial: 'J', bg: 'from-amber-300 to-orange-500', dot: 'bg-rose-500' },
    { initial: 'S', bg: 'from-sky-300 to-blue-500', dot: 'bg-emerald-500' },
    { initial: 'M', bg: 'from-violet-300 to-purple-500', dot: 'bg-fuchsia-500' },
  ];
  return (
    <div className="relative w-full h-32 select-none" aria-hidden="true">
      {/* glow blob */}
      <div className="absolute inset-x-4 top-0 bottom-0 rounded-full bg-[#1D4ED8]/40 blur-2xl" />
      {/* team card */}
      <div className="absolute left-1/2 -translate-x-1/2 top-4 w-40 bg-white rounded-xl shadow-[0_16px_40px_rgba(0,0,0,0.35)] p-2.5 rotate-[5deg]">
        {members.map((m) => (
          <div key={m.initial} className="flex items-center gap-2 py-1">
            <span
              className={`w-5 h-5 rounded-full bg-gradient-to-br ${m.bg} flex items-center justify-center text-white text-[9px] font-bold shrink-0`}
            >
              {m.initial}
            </span>
            <div className="flex-1 space-y-1">
              <div className="h-1.5 rounded bg-slate-200 w-full" />
              <div className="h-1.5 rounded bg-slate-100 w-1/2" />
            </div>
            <span className={`w-2 h-2 rounded-full ${m.dot} shrink-0`} />
          </div>
        ))}
      </div>
      {/* floating chips */}
      <span className="absolute top-1 right-2 w-8 h-8 rounded-lg bg-gradient-to-br from-[#38BDF8] to-[#2563EB] text-white flex items-center justify-center shadow-lg -rotate-6">
        <LayoutDashboard className="w-3.5 h-3.5" />
      </span>
      <span className="absolute top-[56px] -right-1 w-8 h-8 rounded-lg bg-gradient-to-br from-[#34D399] to-[#059669] text-white flex items-center justify-center shadow-lg rotate-6">
        <Files className="w-3.5 h-3.5" />
      </span>
      <span className="absolute bottom-0 right-6 w-9 h-9 rounded-lg bg-gradient-to-br from-[#C084FC] to-[#7C3AED] text-white flex items-center justify-center shadow-lg -rotate-3">
        <CalendarDays className="w-4 h-4" />
      </span>
    </div>
  );
}

/**
 * Public first step of Get Started — asks Personal workspace vs Team site
 * BEFORE account creation, so registration flows straight into the right
 * onboarding. Logged-in users skip straight to the app.
 */
export default function GetStartedPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace('/workspace');
    }
  }, [user, isLoading, router]);

  const choose = (mode: WorkspaceMode) => {
    persistWorkspaceMode(mode);
    router.push(`/auth/register?mode=${mode}`);
  };

  return (
    <div className="min-h-screen lg:h-screen w-full bg-[#F7FAFF] text-slate-900 font-sans flex flex-col items-center select-none relative overflow-hidden">
      {/* background blobs */}
      <div
        className="pointer-events-none absolute -top-32 -right-32 w-[420px] h-[420px] rounded-full bg-[#E4D9FD]/50 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-40 -left-32 w-[480px] h-[480px] rounded-full bg-[#D8E6FD]/60 blur-3xl"
        aria-hidden="true"
      />

      {/* top bar */}
      <header className="relative w-full max-w-6xl px-6 pt-4 flex items-center justify-between shrink-0">
        <Link href="/" className="inline-flex items-center">
          <Logo size="sm" theme="light" showTagline={false} />
        </Link>
        <Stepper />
      </header>

      <main className="relative w-full max-w-5xl px-6 flex-1 min-h-0 flex flex-col items-center justify-center text-center overflow-y-auto py-2">
        <p className="text-[11px] font-bold tracking-[0.22em] text-[#2563EB]">GET STARTED WITH KLYRO</p>
        <h1 className="mt-2 text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#0B1526] leading-tight">
          How do you want to get started?
        </h1>
        <p className="mt-1.5 text-[13px] text-slate-500 leading-snug">
          Choose a workspace for yourself, or create a team site
          <br className="hidden sm:block" />
          {' '}to organize people, work, and projects together.
        </p>

        <div className="mt-5 w-full grid grid-cols-1 lg:grid-cols-2 gap-4 text-left">
          {/* ── Personal card (light) ── */}
          <div className="bg-white rounded-2xl border border-[#E4EAF6] shadow-[0_8px_32px_rgba(15,40,90,0.06)] p-5 flex flex-col">
            <div className="flex flex-row gap-5">
              <div className="flex-1 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#DCE8FD] text-[#2563EB] flex items-center justify-center">
                  <User className="w-5 h-5" />
                </span>
                <h2 className="mt-2.5 text-lg font-extrabold text-[#0B1526]">Personal Workspace</h2>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Your own space to manage your projects, tasks, goals and ideas.
                </p>
                <ul className="mt-3 space-y-2">
                  <CheckItem>Personal projects &amp; tasks</CheckItem>
                  <CheckItem>Notes &amp; ideas</CheckItem>
                  <CheckItem>Calendar &amp; files</CheckItem>
                  <CheckItem>Your own dashboard</CheckItem>
                </ul>
              </div>
              <div className="flex-1 min-w-0 hidden sm:block">
                <PersonalIllustration />
              </div>
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => choose('personal')}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-white border border-slate-100 shadow-[0_4px_14px_rgba(15,40,90,0.10)] text-[13px] font-semibold text-slate-600 hover:text-[#2563EB] hover:border-[#2563EB]/40 transition"
              >
                Choose Personal <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ── Team card (dark) ── */}
          <div className="rounded-2xl p-5 flex flex-col relative overflow-hidden bg-gradient-to-br from-[#0A1735] via-[#101F4B] to-[#1B2A6B] shadow-[0_16px_48px_rgba(10,23,53,0.35)]">
            {/* glow accents */}
            <div
              className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-[#2563EB]/30 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#7C3AED]/25 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative flex flex-row gap-5">
              <div className="flex-1 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#38BDF8] via-[#2563EB] to-[#7C3AED] text-white flex items-center justify-center shadow-lg">
                  <Users className="w-5 h-5" />
                </span>
                <h2 className="mt-2.5 text-lg font-extrabold text-white">Team Site</h2>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  Bring your team together with shared spaces for work, projects and collaboration.
                </p>
                <ul className="mt-3 space-y-2">
                  <CheckItem dark>Team members &amp; roles</CheckItem>
                  <CheckItem dark>Projects &amp; roadmaps</CheckItem>
                  <CheckItem dark>Tasks &amp; workflows</CheckItem>
                  <CheckItem dark>Shared files &amp; meetings</CheckItem>
                </ul>
              </div>
              <div className="flex-1 min-w-0 hidden sm:block">
                <TeamIllustration />
              </div>
            </div>
            <div className="relative mt-4">
              <button
                type="button"
                onClick={() => choose('team')}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white text-[13px] font-semibold shadow-[0_8px_24px_rgba(37,99,235,0.45)] hover:brightness-110 transition"
              >
                Choose Team Site <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-4 w-full max-w-xl shrink-0">
          <span className="flex-1 h-px bg-slate-200" aria-hidden="true" />
          <p className="text-xs text-slate-500 whitespace-nowrap">
            Already have an account?{' '}
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-1 font-bold text-[#2563EB] hover:underline"
            >
              Sign in <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </p>
          <span className="flex-1 h-px bg-slate-200" aria-hidden="true" />
        </div>
      </main>
    </div>
  );
}
