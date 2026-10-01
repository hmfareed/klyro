'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/lib/auth-context';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Rocket,
  AlertCircle,
} from 'lucide-react';
import {
  WORK_TYPE_OPTIONS,
  USE_CASES_BY_WORK_TYPE,
  TEAM_SITE_STEP_INDEX,
  slugifySiteName,
  suggestSiteSlug,
  type TeamSiteStep,
} from './teamSiteData';

/**
 * Jira-style Team Site onboarding.
 * Steps: create-site → work-type → use-cases → first-project → auto-launch.
 * A Team Site is a Klyro Organization with its own `slug.klyro.site` URL.
 */
export default function TeamSiteFlow({ onBackToChoice }: { onBackToChoice: () => void }) {
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  const [teamStep, setTeamStep] = useState<TeamSiteStep>('site');

  // Site
  const [siteName, setSiteName] = useState('');
  const [siteSlug, setSiteSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugStatus, setSlugStatus] = useState<{
    checking: boolean;
    available?: boolean;
    reason?: string;
  }>({ checking: false });

  // Work type + use cases
  const [workType, setWorkType] = useState<string | null>(null);
  const [useCases, setUseCases] = useState<string[]>([]);

  // First project
  const [projectName, setProjectName] = useState('My Kanban Project');

  // Identity passthrough (fresh accounts may not have a username yet).
  // Defaults to visible — it hides only once a usable username is confirmed.
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [needsIdentity, setNeedsIdentity] = useState(true);
  const apiResolvedRef = useRef(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Hydrate identity + suggest a site URL ──
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const res = await fetch('/api/onboarding', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        apiResolvedRef.current = true;
        const u = data.user || {};
        if (u.name) {
          setDisplayName(u.name);
          if (!siteName) {
            setSiteSlug(suggestSiteSlug(u.name));
          }
        }
        if (u.username && !String(u.username).startsWith('user_')) {
          setUsername(u.username);
          setNeedsIdentity(false);
        } else {
          setNeedsIdentity(true);
          if (u.name && !username) {
            setUsername(
              u.name.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 15)
            );
          }
        }
        if (u.avatarUrl) setAvatarUrl(u.avatarUrl);
      } catch {
        /* offline-safe */
      }
    }
    hydrate();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fallback suggestion from session user (only until the API resolves,
  // since the session cookie can hold a stale placeholder username).
  useEffect(() => {
    if (!siteSlug && user?.name) setSiteSlug(suggestSiteSlug(user.name));
    if (user?.name && !displayName) setDisplayName(user.name);
    if (!apiResolvedRef.current && user) {
      const uname = (user as any)?.username;
      if (uname && !String(uname).startsWith('user_')) {
        setUsername((prev) => prev || uname);
        setNeedsIdentity(false);
      } else {
        setNeedsIdentity(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, siteSlug, displayName]);

  // Stale submit errors must not follow the user between steps.
  useEffect(() => {
    setError(null);
  }, [teamStep]);

  // Keep slug in sync with site name until the user edits it manually
  const handleSiteNameChange = (val: string) => {
    setSiteName(val);
    if (!slugTouched) setSiteSlug(slugifySiteName(val));
  };

  // ── Live slug availability ──
  const checkSlug = useCallback(async (val: string) => {
    const normalized = val.toLowerCase().trim();
    if (!normalized || normalized.length < 3) {
      setSlugStatus({ checking: false, available: false, reason: 'Must be at least 3 characters' });
      return;
    }
    setSlugStatus({ checking: true });
    try {
      const res = await fetch(
        `/api/v1/organizations/check-slug?slug=${encodeURIComponent(normalized)}`
      );
      const json = await res.json();
      const data = json.data || {};
      setSlugStatus({
        checking: false,
        available: Boolean(data.available),
        reason: data.reason || (data.available ? 'Available' : 'Unavailable'),
      });
      if (data.slug && data.slug !== normalized) setSiteSlug(data.slug);
    } catch {
      setSlugStatus({ checking: false, available: false, reason: 'Could not verify URL' });
    }
  }, []);

  const slugTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!siteSlug) return;
    if (slugTimer.current) clearTimeout(slugTimer.current);
    slugTimer.current = setTimeout(() => checkSlug(siteSlug), 400);
    return () => {
      if (slugTimer.current) clearTimeout(slugTimer.current);
    };
  }, [siteSlug, checkSlug]);

  const stepNumber = TEAM_SITE_STEP_INDEX[teamStep];
  const useCaseOptions = workType ? USE_CASES_BY_WORK_TYPE[workType] || [] : [];

  const toggleUseCase = (option: string) => {
    setUseCases((prev) => {
      if (prev.includes(option)) return prev.filter((u) => u !== option);
      if (prev.length >= 3) return prev;
      return [...prev, option];
    });
  };

  const canContinueSite =
    siteName.trim().length >= 2 && slugStatus.available === true && !slugStatus.checking;

  const handleLaunch = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        siteName: siteName.trim(),
        siteSlug: siteSlug.toLowerCase().trim(),
        workType,
        useCases,
        projectName: projectName.trim() || 'My Kanban Project',
      };
      if (needsIdentity) {
        payload.username = username.toLowerCase().trim();
        payload.name = displayName.trim();
        if (avatarUrl) payload.avatarUrl = avatarUrl;
      }
      const res = await fetch('/api/onboarding/team-site', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create your team site');
        setSubmitting(false);
        return;
      }
      await refreshUser().catch(() => {});
      router.push(data.redirectUrl || '/workspace');
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white text-slate-900 font-sans flex flex-col items-center select-none">
      {/* Header */}
      <header className="w-full max-w-3xl px-6 pt-6 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center">
          <Logo size="sm" theme="light" showTagline={false} />
        </Link>
        <button
          type="button"
          onClick={onBackToChoice}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to choices</span>
        </button>
      </header>

      {/* Progress dots */}
      <div className="mt-4 flex items-center gap-2">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className={`h-1.5 rounded-full transition-all ${
              n < stepNumber ? 'w-6 bg-primary' : n === stepNumber ? 'w-8 bg-primary' : 'w-4 bg-slate-200'
            }`}
          />
        ))}
      </div>

      <main className="w-full max-w-3xl px-6 pb-16 flex flex-col items-center">
        {error && (
          <div className="mt-4 w-full max-w-xl p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* ── STEP 1: Create a site ── */}
        {teamStep === 'site' && (
          <div className="w-full max-w-xl flex flex-col items-center text-center mt-6">
            <h1 className="text-3xl font-extrabold tracking-tight">Create a site</h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Sites are the shared space where people organize
              <br />
              teams, work, and projects.
            </p>

            <div className="w-full text-left mt-8">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Site name
              </label>
              <input
                type="text"
                value={siteName}
                onChange={(e) => handleSiteNameChange(e.target.value)}
                placeholder="e.g. Kevin Cookie Co"
                maxLength={80}
                autoFocus
                className="w-full bg-white border border-slate-300 focus:border-primary focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none rounded-xl px-4 py-2.5 text-sm transition"
              />
            </div>

            <div className="w-full text-left mt-4">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Your site
              </label>
              <div
                className={`w-full flex items-center bg-white border rounded-xl px-4 py-2.5 transition ${
                  slugStatus.available === true
                    ? 'border-emerald-500 ring-2 ring-emerald-100'
                    : slugStatus.available === false && siteSlug.length >= 3
                    ? 'border-rose-300'
                    : 'border-slate-300 focus-within:border-primary'
                }`}
              >
                <input
                  type="text"
                  value={siteSlug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSiteSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                  }}
                  placeholder="yourteam"
                  maxLength={63}
                  className="flex-1 bg-transparent text-sm font-semibold text-slate-900 placeholder-slate-400 placeholder:font-normal focus:outline-none min-w-0"
                />
                <span className="text-sm text-slate-400 shrink-0">.klyro.site</span>
                <span className="ml-2 shrink-0">
                  {slugStatus.checking ? (
                    <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                  ) : slugStatus.available === true ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  ) : null}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                {slugStatus.checking
                  ? 'Checking availability…'
                  : slugStatus.available === true
                  ? `Good news — ${siteSlug}.klyro.site is available. This site name is just a suggestion. Feel free to change to something your team will recognize.`
                  : slugStatus.reason && siteSlug
                  ? slugStatus.reason
                  : 'This site name is just a suggestion. Feel free to change to something your team will recognize.'}
              </p>
            </div>

            {needsIdentity && (
              <div className="w-full grid grid-cols-2 gap-3 mt-4 text-left">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Your name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ada Lovelace"
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().trim())}
                    placeholder="adalovelace"
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-primary"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={!canContinueSite}
              onClick={() => setTeamStep('work-type')}
              className="mt-6 w-full h-11 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-full shadow-[0_4px_16px_rgba(37,99,235,0.28)] transition"
            >
              Continue
            </button>
          </div>
        )}

        {/* ── STEP 2: What kind of work ── */}
        {teamStep === 'work-type' && (
          <div className="w-full flex flex-col items-center text-center mt-6">
            <h1 className="text-3xl font-extrabold tracking-tight">What kind of work do you do?</h1>
            <p className="mt-2 text-sm text-slate-600">
              This helps us suggest templates that help your team do their best work.
            </p>
            <div className="mt-6 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {WORK_TYPE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = workType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setWorkType(opt.id);
                      setUseCases([]);
                      setTeamStep('use-cases');
                    }}
                    className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-left transition ${
                      selected
                        ? 'border-[#2563EB] ring-1 ring-[#2563EB]'
                        : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="text-sm font-semibold flex-1">{opt.label}</span>
                    {selected && <ArrowRight className="w-4 h-4 text-[#2563EB]" />}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setTeamStep('site')}
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
          </div>
        )}

        {/* ── STEP 3: How will team use ── */}
        {teamStep === 'use-cases' && (
          <div className="w-full max-w-2xl flex flex-col items-center text-center mt-6">
            <h1 className="text-3xl font-extrabold tracking-tight">
              How does your team plan to use Klyro?
            </h1>
            <p className="mt-2 text-sm text-slate-600">Your choices won&apos;t limit what you can do.</p>
            <p className="mt-5 text-sm font-bold">Choose up to 3 options</p>
            <div className="mt-4 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {useCaseOptions.map((option) => {
                const selected = useCases.includes(option);
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => toggleUseCase(option)}
                    className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-left transition ${
                      selected
                        ? 'border-[#2563EB] ring-1 ring-[#2563EB]'
                        : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition ${
                        selected ? 'bg-[#2563EB] border-[#2563EB] text-white' : 'border-slate-300 bg-white'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <span className="text-sm font-semibold">{option}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setTeamStep('work-type')}
                className="px-6 py-2 rounded-full border border-slate-800 text-sm font-semibold hover:bg-slate-50 transition"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setTeamStep('project')}
                className="px-6 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition"
              >
                Continue
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              {useCases.length}/3 selected — you can also skip ahead with none selected
            </p>
          </div>
        )}

        {/* ── STEP 4: Name first project + launch ── */}
        {teamStep === 'project' && (
          <div className="w-full flex flex-col lg:flex-row gap-8 mt-6 items-start">
            <div className="flex-1 w-full">
              <h1 className="text-3xl font-extrabold tracking-tight">Name your first project</h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Projects bring your work to life, helping your team track progress, stay
                organized, and manage tasks.
              </p>
              <div className="mt-6">
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Name your project
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="My Kanban Project"
                  maxLength={80}
                  autoFocus
                  className="w-full bg-white border border-slate-400 focus:border-[#2563EB] focus:outline-none rounded px-4 py-2.5 text-sm transition"
                />
              </div>
              <div className="mt-4 p-3 bg-slate-50 rounded text-left">
                <p className="text-xs font-bold text-slate-700">Example project names:</p>
                <p className="text-xs text-slate-500 mt-1">
                  Team Astro, Visual upgrade, Bug tracking, Product launch
                </p>
              </div>
              {useCases.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {useCases.map((u) => (
                    <span
                      key={u}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-medium"
                    >
                      <Check className="w-3 h-3" /> {u}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTeamStep('use-cases')}
                  disabled={submitting}
                  className="px-5 py-2 rounded border border-slate-300 text-sm font-semibold hover:bg-slate-50 transition disabled:opacity-50"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleLaunch}
                  disabled={submitting || projectName.trim().length < 2}
                  className="inline-flex items-center gap-2 px-6 py-2 rounded bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-semibold transition"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creating your site…</span>
                    </>
                  ) : (
                    <>
                      <Rocket className="w-4 h-4" />
                      <span>Get started</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-3 text-[11px] text-slate-400">
                We&apos;ll create {siteSlug || 'your'}.klyro.site, your first team, the
                “{projectName.trim() || 'My Kanban Project'}” space and starter tasks —
                then launch you straight in.
              </p>
            </div>

            {/* Kanban preview */}
            <div className="w-full lg:w-[340px] shrink-0 relative">
              <div className="absolute -inset-2 rounded-lg overflow-hidden pointer-events-none">
                <div className="absolute left-0 top-0 bottom-0 w-2/3 bg-[#2563EB]" />
                <div className="absolute right-0 top-4 bottom-4 left-1/3 bg-[#FFA900]" />
              </div>
              <div className="relative bg-white rounded shadow-lg p-4 m-2">
                <p className="text-xs font-bold truncate">
                  {projectName.trim() || 'My Kanban Project'}
                </p>
                <div className="mt-1 flex gap-2 text-[10px] text-slate-400">
                  <span className="font-semibold text-slate-700">Board</span>
                  <span>List</span>
                  <span>Timeline</span>
                  <span>Backlog</span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {[
                    { title: 'TO DO', colors: ['bg-blue-500', 'bg-orange-400'] },
                    { title: 'IN PROGRESS', colors: ['bg-green-500', 'bg-blue-500'] },
                    { title: 'DONE', colors: ['bg-blue-500', 'bg-blue-500'] },
                  ].map((col) => (
                    <div key={col.title}>
                      <p className="text-[9px] font-bold text-slate-500">{col.title}</p>
                      <div className="mt-1 space-y-1.5">
                        {col.colors.map((c, i) => (
                          <div key={i} className="bg-slate-50 rounded p-1.5">
                            <div className="h-1 rounded bg-slate-300 w-4/5" />
                            <div className="mt-1.5 flex items-center justify-between">
                              <span className={`w-2 h-2 rounded-[2px] ${c}`} />
                              <span className="h-1 rounded bg-slate-200 w-6" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
