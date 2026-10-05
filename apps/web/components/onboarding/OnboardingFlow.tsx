'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/lib/auth-context';
import TeamSiteFlow from './TeamSiteFlow';
import { TECH_PRESETS, TechnologyIcon } from './TechnologyIcon';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Compass,
  Eye,
  FolderKanban,
  Globe,
  Laptop,
  Layers,
  Loader2,
  Mail,
  MapPin,
  Plus,
  Rocket,
  Search,
  Shield,
  Shuffle,
  Sparkles,
  Terminal,
  Trash2,
  User,
  Users,
  X,
  AlertCircle,
  Linkedin,
  Github,
  Twitter,
  Link as LinkIcon,
  Image as ImageIcon,
} from 'lucide-react';

// ─── Constants ────────────────────────────────────────────────────────────────
const AVATAR_PRESETS = Array.from({ length: 30 }, (_, i) => `/avatars/avatar-${i + 1}.png`);
const SYSTEM_AVATARS = Array.from({ length: 10 }, (_, i) => `/avatars/system-${i + 1}.png`);

function getRandomSystemAvatar(exclude?: string): string {
  const pool = exclude ? SYSTEM_AVATARS.filter((a) => a !== exclude) : SYSTEM_AVATARS;
  return pool[Math.floor(Math.random() * pool.length)] || SYSTEM_AVATARS[0];
}

type StepSlug = 'identity' | 'specializations' | 'tech-stack' | 'profile' | 'complete';

const SIDEBAR_STEPS: Array<{ slug: StepSlug; n: number; label: string; sub: string }> = [
  { slug: 'identity',        n: 1, label: 'Profile Setup',   sub: 'Basic information & identity' },
  { slug: 'specializations', n: 2, label: 'Specializations', sub: 'Engineering domains & topics' },
  { slug: 'tech-stack',      n: 3, label: 'Tech Stack',      sub: 'Languages, frameworks & tools' },
  { slug: 'preferences',     n: 4, label: 'Preferences',     sub: 'Privacy and notifications' } as any,
  { slug: 'complete',        n: 5, label: 'Complete',        sub: "You're all set!" },
];

const SLUG_TO_STEP: Record<string, number> = {
  identity: 1,
  specializations: 2,
  'tech-stack': 3,
  profile: 4,
  preferences: 4,
  complete: 5,
};

const STEP_TO_SLUG: Record<number, string> = {
  1: 'identity',
  2: 'specializations',
  3: 'tech-stack',
  4: 'profile',
  5: 'complete',
};

const SPECIALIZATION_OPTIONS = [
  { id: 'frontend-architecture', name: 'Frontend Architecture',      icon: Laptop,       desc: 'Next.js, React, UI performance & state management' },
  { id: 'backend-systems',       name: 'Backend Systems & APIs',     icon: Layers,       desc: 'Microservices, database design, REST & gRPC' },
  { id: 'ai-llm-engineering',    name: 'AI & LLM Engineering',       icon: Sparkles,     desc: 'Prompting, agents, RAG & local models' },
  { id: 'devops-cloud',          name: 'DevOps & Cloud CI/CD',       icon: Terminal,     desc: 'Docker, Kubernetes, GitHub Actions, AWS' },
  { id: 'mobile-development',    name: 'Mobile App Development',     icon: Code2,        desc: 'React Native, Flutter, Swift & Kotlin' },
  { id: 'system-design',         name: 'System Design & High Scale', icon: FolderKanban, desc: 'Distributed caching, queues & event streams' },
  { id: 'open-source',           name: 'Open Source Software',       icon: Globe,        desc: 'Contributing, community projects & packages' },
  { id: 'cybersecurity-auth',    name: 'Cybersecurity & Auth',       icon: Shield,       desc: 'OAuth, encryption, penetration testing' },
  { id: 'developer-tooling',     name: 'Developer Tooling',          icon: Compass,      desc: 'CLIs, build systems, Turborepo & linters' },
];

export default function OnboardingFlow() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, refreshUser } = useAuth();

  const [step, setStep] = useState(1);
  const totalSteps = 5;

  // Workspace type chooser (Get Started → Personal workspace vs Team site).
  // Team site launches the Jira-style site flow; personal keeps this wizard.
  const [mode, setMode] = useState<'personal' | 'team' | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('mode');
      if (q === 'team' || q === 'personal') {
        setMode(q);
        window.localStorage.setItem('klyro:onboarding-mode', q);
        return;
      }
      const saved = window.localStorage.getItem('klyro:onboarding-mode');
      if (saved === 'team' || saved === 'personal') setMode(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const chooseMode = (m: 'personal' | 'team') => {
    setMode(m);
    try {
      window.localStorage.setItem('klyro:onboarding-mode', m);
    } catch {
      /* storage unavailable */
    }
  };

  // Hydration state
  const [hydrating, setHydrating] = useState(true);
  const hydratedRef = useRef(false);

  // Step 1: Identity & Avatar
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string>(SYSTEM_AVATARS[0]);
  const [isSystemAvatar, setIsSystemAvatar] = useState<boolean>(true);
  const [isShufflingAvatar, setIsShufflingAvatar] = useState<boolean>(false);
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available?: boolean;
    reason?: string;
  }>({ checking: false });

  // Step 2: Specializations
  const [selectedInterests, setSelectedInterests] = useState<string[]>([
    'frontend-architecture',
    'backend-systems',
    'mobile-development',
  ]);
  const [interestSearch, setInterestSearch] = useState('');

  // Step 3: Tech Stack
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([
    'TypeScript',
    'React',
    'Next.js',
  ]);
  const [customLanguage, setCustomLanguage] = useState('');

  // Step 4: Preferences & Details
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');
  const [profileVisibility, setProfileVisibility] = useState<'public' | 'private'>('public');
  const [emailNotifications, setEmailNotifications] = useState(true);

  // Step 5: Workspace
  const [workspaceName, setWorkspaceName] = useState('');
  const [createStarterProject, setCreateStarterProject] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // ── Sync URL step with internal step ──
  useEffect(() => {
    const slugMatch = pathname?.match(/\/onboarding\/([a-z-]+)\/?$/);
    if (slugMatch && SLUG_TO_STEP[slugMatch[1]]) {
      setStep(SLUG_TO_STEP[slugMatch[1]]);
    }
  }, [pathname]);

  // ── Hydrate from server state ──
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const res = await fetch('/api/onboarding', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (cancelled) return;
          const u = data.user || {};
          const ob = data.onboarding || {};
          if (u.name) setDisplayName(u.name);
          if (u.username && !u.username.startsWith('user_')) {
            setUsername(u.username);
          } else if (u.name && !username) {
            setUsername(u.name.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 15));
          }
          if (u.avatarUrl) {
            setAvatarUrl(u.avatarUrl);
            if (AVATAR_PRESETS.includes(u.avatarUrl)) {
              setSelectedPreset(u.avatarUrl);
              setIsSystemAvatar(false);
            } else {
              setIsSystemAvatar(true);
            }
          }
          if (Array.isArray(u.interests) && u.interests.length > 0) {
            setSelectedInterests(u.interests);
          }
          if (Array.isArray(u.skills) && u.skills.length > 0) {
            setSelectedLanguages(u.skills);
          }
          if (u.headline) setHeadline(u.headline);
          if (u.bio) setBio(u.bio);
          if (u.location) setLocation(u.location);
          if (u.website) setWebsite(u.website);

          if (!workspaceName && u.name) {
            setWorkspaceName(`${u.name}'s Workspace`);
          }
        }
      } catch {
        // Fallback gracefully
      } finally {
        if (!cancelled) setHydrating(false);
      }
    }
    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── Fallback prefill from user session ──
  useEffect(() => {
    if (user) {
      if (user.name && !displayName) setDisplayName(user.name);
      if (user.username && !username && !user.username.startsWith('user_')) {
        setUsername(user.username);
      }
      if (!workspaceName && user.name) {
        setWorkspaceName(`${user.name}'s Workspace`);
      }
    }
  }, [user, displayName, username, workspaceName]);

  // ── Username availability checker ──
  const checkUsername = useCallback(async (val: string) => {
    if (!val || val.length < 3) {
      setUsernameStatus({ checking: false, available: false, reason: 'Must be at least 3 characters' });
      return;
    }
    setUsernameStatus({ checking: true });
    try {
      const res = await fetch(`/api/auth/check-username?username=${encodeURIComponent(val)}`);
      const data = await res.json();
      setUsernameStatus({
        checking: false,
        available: Boolean(data.available),
        reason: data.reason,
      });
    } catch {
      setUsernameStatus({ checking: false, available: false, reason: 'Failed to verify availability' });
    }
  }, []);

  useEffect(() => {
    if (!username) return;
    const timer = setTimeout(() => checkUsername(username), 350);
    return () => clearTimeout(timer);
  }, [username, checkUsername]);

  const handleSelectPreset = (url: string) => {
    setSelectedPreset(url);
    setAvatarUrl(url);
    setIsSystemAvatar(false);
  };

  const handleShuffleSystemAvatar = () => {
    if (isShufflingAvatar) return;
    setIsShufflingAvatar(true);
    setTimeout(() => {
      const nextAvatar = getRandomSystemAvatar(avatarUrl);
      setAvatarUrl(nextAvatar);
      setSelectedPreset(null);
      setIsSystemAvatar(true);
      setIsShufflingAvatar(false);
    }, 280);
  };

  const toggleInterest = (id: string) => {
    setSelectedInterests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleLanguage = (lang: string) => {
    setSelectedLanguages((prev) =>
      prev.includes(lang) ? prev.filter((item) => item !== lang) : [...prev, lang]
    );
  };

  const handleAddCustomLanguage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customLanguage.trim();
    if (!trimmed) return;
    if (!selectedLanguages.includes(trimmed)) {
      setSelectedLanguages((prev) => [...prev, trimmed]);
    }
    setCustomLanguage('');
  };

  const persistCurrentStep = async (nextStepNumber: number) => {
    // Optionally save draft to backend
    try {
      if (step === 1) {
        await fetch('/api/onboarding/identity', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ displayName, username, avatarUrl }),
        });
      } else if (step === 2) {
        await fetch('/api/onboarding/specializations', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ specializations: selectedInterests }),
        });
      } else if (step === 3) {
        await fetch('/api/onboarding/tech-stack', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ technologies: selectedLanguages }),
        });
      } else if (step === 4) {
        await fetch('/api/onboarding/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ headline, bio, location, website }),
        });
      }
    } catch {
      // Draft autosave errors are silent
    }
  };

  const goToStep = (s: number) => {
    setSubmitError(null);
    setStep(s);
    const slug = STEP_TO_SLUG[s];
    if (slug && pathname?.startsWith('/onboarding/')) {
      router.push(`/onboarding/${slug}`);
    }
  };

  const handleNext = async () => {
    if (step === 1) {
      if (!displayName.trim()) {
        setSubmitError('Please enter your display name.');
        return;
      }
      if (!username.trim() || !usernameStatus.available) {
        setSubmitError('Please choose a valid and available username.');
        return;
      }
    }
    await persistCurrentStep(step + 1);
    goToStep(Math.min(step + 1, totalSteps));
  };

  const handleBack = () => {
    setSubmitError(null);
    goToStep(Math.max(step - 1, 1));
  };

  const handleSkipStep = (currentStep: number) => {
    setSubmitError(null);
    if (currentStep < totalSteps) {
      goToStep(currentStep + 1);
    } else {
      handleFinishOnboarding(true);
    }
  };

  const handleFinishOnboarding = async (isSkipped = false) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const finalWorkspaceName = isSkipped
        ? `${displayName.trim() || 'My'}'s Workspace`
        : workspaceName.trim() || `${displayName.trim() || 'My'}'s Workspace`;

      const payload = {
        username: username.toLowerCase().trim(),
        name: displayName.trim(),
        interests: selectedInterests,
        skills: selectedLanguages,
        headline: isSkipped ? '' : headline.trim(),
        bio: isSkipped ? '' : bio.trim(),
        avatarUrl,
        location: isSkipped ? '' : location.trim(),
        website: isSkipped ? '' : website.trim(),
        workspaceName: finalWorkspaceName,
        createDefaultProject: isSkipped ? true : createStarterProject,
        // Lock Jira-style separation: personal = solo-only, team = shared site.
        accountType: mode === 'team' ? 'team' : 'personal',
      };

      // Try complete endpoint first, fallback to legacy POST /api/onboarding
      let res = await fetch('/api/onboarding/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        res = await fetch('/api/onboarding', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Failed to complete onboarding');
        setIsSubmitting(false);
        return;
      }

      await refreshUser().catch(() => {});
      router.push('/workspace');
    } catch (err: any) {
      setSubmitError(err.message || 'An unexpected error occurred');
      setIsSubmitting(false);
    }
  };

  const filteredInterests = SPECIALIZATION_OPTIONS.filter((o) =>
    !interestSearch || o.name.toLowerCase().includes(interestSearch.toLowerCase())
  );

  // ── Team-site branch: Jira-style site onboarding ──
  if (mode === 'team') {
    return (
      <TeamSiteFlow
        onBackToChoice={() => {
          setMode(null);
          try {
            window.localStorage.removeItem('klyro:onboarding-mode');
          } catch {
            /* storage unavailable */
          }
        }}
      />
    );
  }

  // ── Mode chooser: first screen after Get Started ──
  if (mode === null) {
    return (
      <div className="min-h-screen w-full bg-white text-slate-900 font-sans flex flex-col items-center select-none">
        <header className="w-full max-w-3xl px-6 pt-6 flex items-center">
          <Link href="/" className="inline-flex items-center">
            <Logo size="sm" theme="light" showTagline={false} />
          </Link>
        </header>
        <main className="w-full max-w-2xl px-6 pb-16 flex flex-col items-center text-center mt-8">
          <h1 className="text-3xl font-extrabold tracking-tight">How do you want to get started?</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Choose a personal workspace for solo work,
            <br />
            or create a team site to organize people, work, and projects together.
          </p>
          <div className="mt-8 w-full grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            <button
              type="button"
              onClick={() => chooseMode('personal')}
              className="p-5 rounded-2xl border border-slate-200 hover:border-[#2563EB] hover:ring-1 hover:ring-[#2563EB] transition text-left bg-white"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-3">
                <User className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold">Personal workspace</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Solo projects, tasks and roadmaps. Just for you — invite up to 2 mates to your spaces.
              </p>
              <p className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#2563EB]">
                Start personal <ArrowRight className="w-3.5 h-3.5" />
              </p>
            </button>
            <button
              type="button"
              onClick={() => chooseMode('team')}
              className="p-5 rounded-2xl border-2 border-[#2563EB] bg-blue-50/40 hover:bg-blue-50 transition text-left relative"
            >
              <span className="absolute top-4 right-4 px-2 py-0.5 rounded-full bg-[#2563EB] text-white text-[10px] font-bold">
                For teams
              </span>
              <div className="w-10 h-10 rounded-xl bg-[#2563EB] text-white flex items-center justify-center mb-3">
                <Users className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold">Team site</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Your team&apos;s shared space at <span className="font-semibold">yourteam.klyro.site</span> —
                with guided setup and a first project ready to launch.
              </p>
              <p className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#2563EB]">
                Create a site <ArrowRight className="w-3.5 h-3.5" />
              </p>
            </button>
          </div>
          <p className="mt-4 text-[11px] text-slate-400">
            Personal accounts are for your own work and can&apos;t create organizations. Team sites are shared.
          </p>
        </main>
      </div>
    );
  }

  return (
    <div className="h-screen max-h-screen w-screen bg-surface-sunken text-slate-900 font-sans flex flex-col overflow-hidden select-none">
      {/* ─── Top Header (Seamless with page, no border) ─── */}
      <header className="h-14 px-8 flex items-center justify-between shrink-0">
        <Link href="/" className="inline-flex items-center">
          <Logo size="sm" theme="light" showTagline={false} />
        </Link>

        {/* Continuous Step Line Progress */}
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 font-medium">Step {step} of {totalSteps}</span>
          <div className="relative flex items-center w-36 h-2">
            {/* Base gray line */}
            <div className="absolute left-0 right-0 h-[2px] bg-slate-200 rounded-full" />
            {/* Active blue line */}
            <div
              className="absolute left-0 h-[2px] bg-primary transition-all duration-300"
              style={{ width: `${((step - 1) / (totalSteps - 1)) * 100}%` }}
            />
            {/* 5 Dots */}
            <div className="absolute inset-0 flex items-center justify-between pointer-events-none">
              {Array.from({ length: totalSteps }).map((_, i) => {
                const s = i + 1;
                const isPassed = s < step;
                const isCurrent = s === step;
                return (
                  <div
                    key={s}
                    className={`rounded-full transition-all duration-200 ${
                      isCurrent
                        ? 'w-3.5 h-3.5 bg-primary ring-2 ring-blue-100 shadow-xs'
                        : isPassed
                        ? 'w-2.5 h-2.5 bg-primary'
                        : 'w-2.5 h-2.5 bg-slate-300'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* ─── Main 3-Column Content Body (Height locked to screen) ─── */}
      <div className="flex-1 flex px-8 pb-5 gap-6 min-h-0 overflow-hidden">
        {/* ── Column 1: Left Step Sidebar ── */}
        <aside className="w-56 shrink-0 flex flex-col justify-between py-1 h-full">
          <nav className="space-y-3">
            {SIDEBAR_STEPS.map(({ n, label, sub }) => {
              const isCompleted = n < step;
              const isActive = n === step;
              return (
                <div
                  key={n}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition-all ${
                    isActive
                      ? 'bg-[#F0F5FF]'
                      : 'bg-transparent'
                  }`}
                >
                  {/* Step circle */}
                  <div className="relative shrink-0">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        isActive
                          ? 'bg-primary text-white'
                          : isCompleted
                          ? 'bg-[#EBF2FE] text-slate-700'
                          : 'bg-[#EEF2F6] text-slate-500'
                      }`}
                    >
                      {n}
                    </div>
                    {isCompleted && (
                      <div className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center text-white">
                        <Check className="w-2 h-2 stroke-[3]" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold leading-tight truncate ${
                        isActive ? 'text-primary' : 'text-slate-800'
                      }`}
                    >
                      {label}
                    </p>
                    <p className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                      {sub}
                    </p>
                  </div>
                </div>
              );
            })}
          </nav>

          {/* Need help? card */}
          <div className="p-3 bg-[#F0F5FF] rounded-2xl flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-primary">Need help?</p>
              <p className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">
                You can always update these settings later from your profile.
              </p>
            </div>
          </div>
        </aside>

        {/* ── Column 2: Center Interactive Content ── */}
        <main className="flex-1 flex flex-col justify-between min-w-0 bg-transparent py-1 h-full pr-1">
          {submitError && (
            <div className="mb-2 p-2.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-700 shrink-0">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════
              STEP 1: PROFILE SETUP
          ════════════════════════════════════════════════════════ */}
          {step === 1 && (
            <div className="flex-1 flex flex-col justify-between min-h-0">
              <div className="space-y-3">
                {/* Badge & Title */}
                <div>
                  <span className="inline-block px-3 py-0.5 rounded-full text-xs font-semibold bg-primary-soft text-primary mb-1">
                    Profile Setup
                  </span>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 leading-tight">
                    Let&apos;s set up your profile
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tell us about yourself. This will help others get to know you and collaborate with you on Klyro.
                  </p>
                </div>

                {/* Display Name */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-1">
                    <User className="w-3.5 h-3.5 text-primary" /> Display Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Mohammed Fareed"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 transition"
                  />
                </div>

                {/* Unique Username */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-1">
                    <span className="text-primary font-bold text-xs">@</span> Unique Username
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="mohfareedtest1_4220"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase().trim())}
                      className="w-full bg-white border border-slate-200 focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl px-3.5 py-2 pr-9 text-xs text-slate-900 placeholder-slate-400 transition"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      {usernameStatus.checking ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />
                      ) : usernameStatus.available ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      ) : username.length >= 3 ? (
                        <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                      ) : null}
                    </div>
                  </div>
                  {username.length > 0 && (
                    <p className={`text-[11px] mt-1 font-medium flex items-center gap-1 ${
                      usernameStatus.available ? 'text-emerald-600' : 'text-rose-500'
                    }`}>
                      {usernameStatus.checking
                        ? 'Checking availability...'
                        : usernameStatus.available
                        ? <><CheckCircle2 className="w-3 h-3" /> @{username} is available</>
                        : usernameStatus.reason || 'Handle unavailable'}
                    </p>
                  )}
                </div>

                {/* Account Email */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" /> Account Email
                  </label>
                  <input
                    type="text"
                    disabled
                    value={user?.email || 'mohfareedtest1@gmail.com'}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-500 rounded-xl px-3.5 py-2 text-xs cursor-not-allowed"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">Personal or work email linked to your account.</p>
                </div>

                {/* Choose an Avatar */}
                <div>
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
                    <label className="text-xs font-semibold text-slate-800">Choose an Avatar</label>
                  </div>
                  <p className="text-[10px] text-slate-400 mb-1.5">30 developer avatars available, or skip to get a system icon.</p>

                  {/* 30 Avatars Grid */}
                  <div className="border border-slate-200 bg-white rounded-2xl p-2 shadow-2xs">
                    <div className="grid grid-cols-10 gap-1.5">
                      {AVATAR_PRESETS.slice(0, 29).map((url, i) => {
                        const isSelected = selectedPreset === url;
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleSelectPreset(url)}
                            className={`relative aspect-square rounded-full overflow-hidden border-2 transition-transform hover:scale-110 ${
                              isSelected
                                ? 'border-primary ring-2 ring-blue-200 scale-105'
                                : 'border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <img src={url} alt={`Avatar ${i + 1}`} className="w-full h-full object-cover" />
                          </button>
                        );
                      })}
                      {/* 30th Avatar or '...' more */}
                      <button
                        type="button"
                        onClick={() => handleSelectPreset(AVATAR_PRESETS[29])}
                        className={`relative aspect-square rounded-full overflow-hidden border-2 transition-transform hover:scale-110 flex items-center justify-center bg-slate-100 ${
                          selectedPreset === AVATAR_PRESETS[29]
                            ? 'border-primary ring-2 ring-blue-200'
                            : 'border-slate-200'
                        }`}
                      >
                        <span className="text-xs text-slate-500 font-bold">•••</span>
                      </button>
                    </div>
                  </div>

                  {/* System Icon Auto-assigned Bar */}
                  <div className="mt-2 px-3 py-2 bg-white border border-slate-200 rounded-2xl flex items-center justify-between shadow-2xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                        <img
                          src={avatarUrl}
                          alt="System avatar"
                          suppressHydrationWarning
                          className={`w-full h-full object-cover transition-opacity ${isShufflingAvatar ? 'opacity-30' : ''}`}
                        />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-800 leading-tight">System icon auto-assigned</p>
                        <p className="text-[10px] text-slate-400 leading-tight mt-0.5">(avatar will be generated if not selected)</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleShuffleSystemAvatar}
                      disabled={isShufflingAvatar}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-primary font-semibold text-xs shadow-2xs transition disabled:opacity-60"
                    >
                      <Shuffle className={`w-3.5 h-3.5 ${isShufflingAvatar ? 'animate-spin' : ''}`} />
                      <span>Shuffle Icon</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Full Width Next Button (Matching Step 1 Screenshot Exactly) */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleNext}
                  className="w-full h-11 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(37,99,235,0.28)] transition"
                >
                  <span>Next</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════
              STEP 2: SPECIALIZATIONS
          ════════════════════════════════════════════════════════ */}
          {step === 2 && (
            <div className="flex-1 flex flex-col justify-between min-h-0">
              <div className="space-y-2.5">
                {/* Badge & Title */}
                <div>
                  <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-semibold bg-primary-soft text-primary mb-1">
                    <Compass className="w-3.5 h-3.5" /> Specializations
                  </span>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 leading-tight">
                    What are your engineering interests?
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select the engineering domains and topics you love working on. This customizes your feed and project suggestions.
                  </p>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search for a domain or topic..."
                    value={interestSearch}
                    onChange={(e) => setInterestSearch(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-9 pr-3.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 transition"
                  />
                </div>

                {/* 3x3 Grid of 9 Specializations */}
                <div className="grid grid-cols-3 gap-2">
                  {filteredInterests.map((item) => {
                    const isSelected = selectedInterests.includes(item.id);
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleInterest(item.id)}
                        className={`relative p-2.5 rounded-2xl text-left border transition-all ${
                          isSelected
                            ? 'bg-[#F0F6FF] border-primary shadow-xs'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {isSelected && (
                          <div className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-primary flex items-center justify-center">
                            <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                          </div>
                        )}
                        <div
                          className={`w-7 h-7 rounded-xl flex items-center justify-center mb-1.5 ${
                            isSelected ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <p className="text-xs font-bold text-slate-900 leading-tight">{item.name}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5 leading-snug line-clamp-2">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Summary Card */}
              <div className="p-2.5 bg-white border border-slate-200 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-bold text-slate-800">
                    Selected: {selectedInterests.length} areas
                  </span>
                  {selectedInterests.map((id) => {
                    const item = SPECIALIZATION_OPTIONS.find((o) => o.id === id);
                    if (!item) return null;
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-soft text-primary border border-blue-200 text-[10px] font-medium"
                      >
                        {item.name}
                        <button
                          type="button"
                          onClick={() => toggleInterest(id)}
                          className="hover:text-rose-500 ml-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
                {selectedInterests.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedInterests([])}
                    className="text-xs font-semibold text-primary hover:underline shrink-0 ml-2"
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════
              STEP 3: TECH STACK
          ════════════════════════════════════════════════════════ */}
          {step === 3 && (
            <div className="flex-1 flex flex-col justify-between min-h-0">
              <div className="space-y-2.5">
                {/* Badge, Title & Skip Button */}
                <div className="flex items-start justify-between">
                  <div>
                    <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-semibold bg-primary-soft text-primary mb-1">
                      <Code2 className="w-3.5 h-3.5" /> Tech Stack
                    </span>
                    <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 leading-tight">
                      Select your programming languages & frameworks
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tag the languages you write in daily. You can click on presets or type your own custom tools.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSkipStep(3)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3.5 py-1 rounded-xl border border-slate-200 hover:bg-slate-50 transition shrink-0"
                  >
                    <span>Skip</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Add Custom Tag Bar */}
                <form onSubmit={handleAddCustomLanguage} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Add custom language or tool (e.g. Bun, Elixir, Kafka)..."
                      value={customLanguage}
                      onChange={(e) => setCustomLanguage(e.target.value)}
                      className="w-full bg-white border border-slate-200 focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-9 pr-3.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 transition"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-4 py-1.5 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-xs transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </form>

                {/* Popular Presets */}
                <div>
                  <p className="text-xs font-bold text-slate-800 mb-1.5">Popular Presets</p>
                  <div className="flex flex-wrap gap-1.5">
                    {TECH_PRESETS.map((t) => {
                      const isSelected = selectedLanguages.includes(t.name);
                      return (
                        <button
                          key={t.name}
                          type="button"
                          onClick={() => toggleLanguage(t.name)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition ${
                            isSelected
                              ? 'border-primary bg-primary-soft text-primary'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <TechnologyIcon technology={t} size={14} tileSize={18} />
                          <span>{t.name}</span>
                          {isSelected && <Check className="w-3 h-3 text-primary stroke-[3]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Technologies Row */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-800">
                      Selected Technologies <span className="font-normal text-slate-400">· {selectedLanguages.length} technologies</span>
                    </span>
                    {selectedLanguages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedLanguages([])}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-500 transition"
                      >
                        <Trash2 className="w-3 h-3" /> Clear all
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedLanguages.map((l) => (
                      <span
                        key={l}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-800 shadow-2xs"
                      >
                        <TechnologyIcon technology={l} size={13} tileSize={16} />
                        <span>{l}</span>
                        <button
                          type="button"
                          onClick={() => toggleLanguage(l)}
                          className="hover:text-rose-500 ml-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Step 3 Bottom Navigation Bar under Center Column */}
              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-2xs transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <span className="text-[11px] text-slate-400">Optional — you can skip or update anytime</span>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-6 py-2 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-xl shadow-[0_4px_16px_rgba(37,99,235,0.28)] transition"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════
              STEP 4: PREFERENCES & SOCIALS
          ════════════════════════════════════════════════════════ */}
          {step === 4 && (
            <div className="flex-1 flex flex-col justify-between min-h-0">
              <div className="space-y-2.5">
                {/* Badge, Title & Skip Button */}
                <div className="flex items-start justify-between">
                  <div>
                    <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-semibold bg-primary-soft text-primary mb-1">
                      <Sparkles className="w-3.5 h-3.5" /> Preferences
                    </span>
                    <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 leading-tight">
                      Tell the community a little about yourself
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                      All these details are optional and can be updated anytime from your account settings.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSkipStep(4)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3.5 py-1 rounded-xl border border-slate-200 hover:bg-slate-50 transition shrink-0"
                  >
                    <span>Skip</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* 2-Column Compact Layout */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-800 mb-0.5">Headline</label>
                      <input
                        type="text"
                        placeholder="e.g. Senior Software Engineer @ Acme"
                        value={headline}
                        onChange={(e) => setHeadline(e.target.value)}
                        maxLength={120}
                        className="w-full bg-white border border-slate-200 focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-800 mb-0.5">Location</label>
                      <div className="relative">
                        <MapPin className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="e.g. San Francisco, CA or Remote"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          className="w-full bg-white border border-slate-200 focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 transition"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-800 mb-0.5">Website or Portfolio</label>
                      <div className="relative">
                        <Globe className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="url"
                          placeholder="https://github.com/..."
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                          className="w-full bg-white border border-slate-200 focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 transition"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-800 mb-0.5">Short Bio</label>
                      <textarea
                        rows={2}
                        placeholder="Briefly describe what you're working on or interested in..."
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        maxLength={250}
                        className="w-full bg-white border border-slate-200 focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl p-2 text-xs text-slate-900 placeholder-slate-400 transition resize-none"
                      />
                    </div>
                    {/* Profile Visibility */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-800 mb-0.5">Profile Visibility</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setProfileVisibility('public')}
                          className={`p-1.5 rounded-xl border text-left transition ${
                            profileVisibility === 'public'
                              ? 'border-primary bg-primary-soft'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800">Public</span>
                            {profileVisibility === 'public' && <Check className="w-3 h-3 text-primary" />}
                          </div>
                          <p className="text-[9.5px] text-slate-500 leading-tight">Visible to community</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setProfileVisibility('private')}
                          className={`p-1.5 rounded-xl border text-left transition ${
                            profileVisibility === 'private'
                              ? 'border-primary bg-primary-soft'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800">Private</span>
                            {profileVisibility === 'private' && <Check className="w-3 h-3 text-primary" />}
                          </div>
                          <p className="text-[9.5px] text-slate-500 leading-tight">Followers only</p>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Email Notifications Toggle */}
                <div
                  className="px-3 py-2 bg-white border border-slate-200 rounded-2xl flex items-center justify-between cursor-pointer"
                  onClick={() => setEmailNotifications((v) => !v)}
                >
                  <div>
                    <p className="text-xs font-bold text-slate-800 leading-tight">Email Notifications</p>
                    <p className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      Receive updates on project invites, team activity, and tasks.
                    </p>
                  </div>
                  <div
                    className={`w-9 h-5 rounded-full flex items-center transition-colors px-0.5 shrink-0 ${
                      emailNotifications ? 'bg-primary' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                        emailNotifications ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════
              STEP 5: WORKSPACE SETUP & COMPLETE
          ════════════════════════════════════════════════════════ */}
          {step === 5 && (
            <div className="flex-1 flex flex-col justify-between min-h-0">
              <div className="space-y-2.5">
                {/* Badge & Title */}
                <div>
                  <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 mb-1 border border-emerald-200">
                    <Rocket className="w-3.5 h-3.5 text-emerald-600" /> Complete
                  </span>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 leading-tight">
                    Ready to launch your workspace!
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Your workspace is where your teams, projects, tasks, roadmaps, and collaboration happen.
                  </p>
                </div>

                {/* Workspace Name Input */}
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">Workspace Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mohammed's Workspace"
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl px-3.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 transition"
                  />
                </div>

                {/* Starter Project Toggle */}
                <div
                  className="p-2.5 bg-white border border-slate-200 rounded-2xl flex items-center justify-between cursor-pointer"
                  onClick={() => setCreateStarterProject((v) => !v)}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-xl bg-blue-50 text-primary flex items-center justify-center shrink-0">
                      <FolderKanban className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 leading-tight">Create Starter Project</p>
                      <p className="text-[10px] text-slate-500 leading-tight mt-0.5">
                        Includes pre-configured Kanban boards, milestones, and sample roadmap tasks.
                      </p>
                    </div>
                  </div>
                  <div
                    className={`w-9 h-5 rounded-full flex items-center transition-colors px-0.5 shrink-0 ${
                      createStarterProject ? 'bg-primary' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                        createStarterProject ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </div>

                {/* 4-Item Summary Grid */}
                <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-2xl space-y-1.5">
                  <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Everything is ready!</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 bg-surface/80 rounded-xl border border-emerald-100">
                      <p className="text-[9.5px] text-emerald-600 font-semibold">Developer Handle</p>
                      <p className="text-slate-800 font-bold truncate">@{username || 'handle'}</p>
                    </div>
                    <div className="p-2 bg-surface/80 rounded-xl border border-emerald-100">
                      <p className="text-[9.5px] text-emerald-600 font-semibold">Specializations</p>
                      <p className="text-slate-800 font-bold">{selectedInterests.length} areas chosen</p>
                    </div>
                    <div className="p-2 bg-surface/80 rounded-xl border border-emerald-100">
                      <p className="text-[9.5px] text-emerald-600 font-semibold">Tech Stack</p>
                      <p className="text-slate-800 font-bold truncate">
                        {selectedLanguages.length > 0 ? selectedLanguages.join(', ') : 'General'}
                      </p>
                    </div>
                    <div className="p-2 bg-surface/80 rounded-xl border border-emerald-100">
                      <p className="text-[9.5px] text-emerald-600 font-semibold">Primary Workspace</p>
                      <p className="text-slate-800 font-bold truncate">
                        {workspaceName || `${displayName || 'My'}'s Workspace`}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* ── Column 3: Right Preview & Navigation Panel ── */}
        <div className="w-[340px] lg:w-[370px] xl:w-[390px] shrink-0 flex flex-col justify-between py-1 h-full min-h-0">
          {/* STEP 3 SPECIFIC RIGHT SIDE */}
          {step === 3 ? (
            <div className="flex-1 flex flex-col justify-between min-h-0 space-y-3">
              {/* Card 1: Your Tech Stack */}
              <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-2xs space-y-2.5 flex-1 overflow-y-auto">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-xl bg-blue-50 text-primary flex items-center justify-center shrink-0">
                    <Code2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 leading-tight">Your Tech Stack</h3>
                    <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                      These are the technologies you&apos;ll be known for and can be matched with relevant projects.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  {selectedLanguages.map((l) => (
                    <div
                      key={l}
                      className="flex items-center justify-between p-1.5 px-2 rounded-xl bg-surface-sunken border border-slate-100"
                    >
                      <div className="flex items-center gap-2">
                        <TechnologyIcon technology={l} size={13} tileSize={18} />
                        <span className="text-xs font-semibold text-slate-800">{l}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleLanguage(l)}
                        className="text-slate-400 hover:text-rose-500 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Card 2: Why this matters? */}
              <div className="p-3 bg-primary-soft border border-blue-100 rounded-2xl flex items-start gap-2.5 shrink-0">
                <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-primary">Why this matters?</p>
                  <p className="text-[10.5px] text-blue-700/80 mt-0.5 leading-snug">
                    Your tech stack helps us match you with the right projects, teams and opportunities across Klyro.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* STEPS 1, 2, 4, 5: LIVE PROFILE PREVIEW */
            <div className="flex-1 flex flex-col justify-between min-h-0">
              {/* Profile Card Container (matches design exactly) */}
              <div className="bg-white border border-[#E2E8F0] rounded-3xl p-4 sm:p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-y-auto">
                {/* Header title */}
                <div className="flex items-center gap-1.5 text-slate-700">
                  <Eye className="w-4 h-4 text-slate-700" />
                  <span className="text-xs font-bold text-slate-900">
                    {step === 1 ? 'Live Profile Preview' : 'Your Profile Preview'}
                  </span>
                </div>
                <p className="text-[10.5px] text-slate-400 mt-0.5 mb-3">
                  This is how your profile will look to others.
                </p>

                {/* Banner */}
                <div className="relative w-full h-32 sm:h-36 rounded-2xl overflow-hidden bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#9333EA]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/default-profile-banner.png"
                    alt="Profile banner"
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Centered Avatar Overlapping Banner */}
                <div className="flex justify-center -mt-10 sm:-mt-11 relative z-10">
                  <div className="relative inline-block">
                    <div className="w-20 h-20 rounded-full border-4 border-white bg-white overflow-hidden shadow-sm">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={avatarUrl}
                        alt="Avatar preview"
                        suppressHydrationWarning
                        className={`w-full h-full object-cover transition-opacity duration-200 ${
                          isShufflingAvatar ? 'opacity-30' : ''
                        }`}
                      />
                    </div>
                    {/* Status dot displayed fully on the avatar perimeter */}
                    <span
                      aria-label="Online status"
                      className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white shadow-xs z-20 pointer-events-none"
                    />
                  </div>
                </div>

                {/* Name & Handle */}
                <div className="text-center mt-2">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight">
                    {displayName || 'Mohammed Fareed'}
                  </h3>
                  <p className="text-xs text-primary font-semibold mt-0.5">
                    @{username || 'mohfareedtest1_4220'}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                    {user?.email || 'mohfareedtest1@gmail.com'}
                  </p>
                </div>

                {/* Auto / Developer badge */}
                <div className="flex justify-center mt-2">
                  <span className="px-3 py-0.5 rounded-full border border-slate-200 bg-slate-50 text-[10.5px] font-medium text-slate-600">
                    {isSystemAvatar ? 'System Avatar (Auto)' : 'Developer Avatar'}
                  </span>
                </div>

                {/* 4-Stat Box */}
                <div className="grid grid-cols-4 divide-x divide-slate-100 py-2.5 mt-3.5 bg-white border border-slate-100 rounded-2xl text-center shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-primary">0</div>
                    <div className="text-[10px] text-slate-500 font-medium mt-0.5">Projects</div>
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-primary">0</div>
                    <div className="text-[10px] text-slate-500 font-medium mt-0.5">Tasks</div>
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-primary">0</div>
                    <div className="text-[10px] text-slate-500 font-medium mt-0.5">Roadmaps</div>
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-primary">0</div>
                    <div className="text-[10px] text-slate-500 font-medium mt-0.5">Teams</div>
                  </div>
                </div>

                {/* About Box */}
                <div className="mt-3 p-3.5 border border-slate-100 rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 mb-1">
                    <User className="w-3.5 h-3.5 text-primary" />
                    <span>About</span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-snug line-clamp-2">
                    {bio || headline || 'Your bio will appear here once you add it in your profile settings.'}
                  </p>

                  {/* Social Icons Row */}
                  <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-slate-50">
                    <div className="w-7 h-7 rounded-full bg-primary-soft text-[#0A66C2] flex items-center justify-center">
                      <Linkedin className="w-3.5 h-3.5 fill-current" />
                    </div>
                    <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-800 flex items-center justify-center">
                      <Github className="w-3.5 h-3.5 fill-current" />
                    </div>
                    <div className="w-7 h-7 rounded-full bg-primary-soft text-slate-800 flex items-center justify-center">
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                    </div>
                    <div className="w-7 h-7 rounded-full bg-primary-soft text-primary flex items-center justify-center">
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M19.13 5.09C15.22 9.14 10 10.44 2.25 10.94" />
                        <path d="M21.75 12.84c-6.62-1.41-12.14 1-16.38 6.32" />
                        <path d="M8.56 2.75c4.37 6 6 9.42 8 17.72" />
                      </svg>
                    </div>
                    <div className="w-7 h-7 rounded-full bg-primary-soft text-[#0057FF] flex items-center justify-center">
                      <span className="text-[9.5px] font-extrabold font-sans">Bē</span>
                    </div>
                    <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center">
                      <LinkIcon className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Navigation Box for Steps 2, 4, 5 */}
              {step !== 1 && (
                <div className="p-2.5 bg-white border border-slate-200 rounded-2xl flex items-center justify-between shadow-2xs mt-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-2xs transition"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>

                  {step === 5 ? (
                    <button
                      type="button"
                      onClick={() => handleFinishOnboarding(false)}
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-1.5 px-5 py-1.5 bg-primary hover:bg-primary-hover disabled:opacity-60 text-white text-xs font-semibold rounded-xl shadow-[0_4px_16px_rgba(37,99,235,0.28)] transition"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Launching...</span>
                        </>
                      ) : (
                        <>
                          <span>Finish & Launch</span>
                          <Rocket className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="inline-flex items-center gap-1.5 px-5 py-1.5 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-xl shadow-[0_4px_16px_rgba(37,99,235,0.28)] transition"
                    >
                      <span>Next</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
