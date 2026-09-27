'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/lib/auth-context';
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
  MapPin,
  Plus,
  Rocket,
  Search,
  Shield,
  Shuffle,
  Sparkles,
  Terminal,
  User,
  X,
  AlertCircle,
  Linkedin,
  Github,
  Twitter,
  Link as LinkIcon,
} from 'lucide-react';

// ─── Constants ────────────────────────────────────────────────────────────────
const AVATAR_PRESETS = Array.from({ length: 30 }, (_, i) => `/avatars/avatar-${i + 1}.png`);
const SYSTEM_AVATARS = Array.from({ length: 10 }, (_, i) => `/avatars/system-${i + 1}.png`);

function getRandomSystemAvatar(): string {
  return SYSTEM_AVATARS[Math.floor(Math.random() * SYSTEM_AVATARS.length)];
}

const STEPS = [
  { n: 1, label: 'Profile Setup',    sub: 'Basic information & identity' },
  { n: 2, label: 'Specializations',  sub: 'Engineering domains & topics' },
  { n: 3, label: 'Tech Stack',       sub: 'Languages, frameworks & tools' },
  { n: 4, label: 'Preferences',      sub: 'Privacy and notifications' },
  { n: 5, label: 'Complete',         sub: "You're all set!" },
];

const INTEREST_OPTIONS = [
  { id: 'frontend',     name: 'Frontend Architecture',      icon: Laptop,      desc: 'Next.js, React, UI performance & state management' },
  { id: 'backend',      name: 'Backend Systems & APIs',     icon: Layers,      desc: 'Microservices, database design, REST & gRPC' },
  { id: 'ai',           name: 'AI & LLM Engineering',       icon: Sparkles,    desc: 'Prompting, agents, RAG & local models' },
  { id: 'devops',       name: 'DevOps & Cloud CI/CD',       icon: Terminal,    desc: 'Docker, Kubernetes, GitHub Actions, AWS' },
  { id: 'mobile',       name: 'Mobile App Development',     icon: Code2,       desc: 'React Native, Flutter, Swift & Kotlin' },
  { id: 'system_design',name: 'System Design & High Scale', icon: FolderKanban,desc: 'Distributed caching, queues & event streams' },
  { id: 'opensource',   name: 'Open Source Software',       icon: Globe,       desc: 'Contributing, community projects & packages' },
  { id: 'security',     name: 'Cybersecurity & Auth',       icon: Shield,      desc: 'OAuth, encryption, penetration testing' },
  { id: 'devtools',     name: 'Developer Tooling',          icon: Compass,     desc: 'CLIs, build systems, Turborepo & linters' },
];

// Tech stack with simple colored icon initials
const TECH_PRESETS = [
  { name: 'TypeScript', color: '#3178C6', bg: '#EFF6FF', initials: 'TS' },
  { name: 'JavaScript', color: '#F7DF1E', bg: '#FEFCE8', initials: 'JS' },
  { name: 'Python',     color: '#3776AB', bg: '#EFF6FF', initials: 'Py' },
  { name: 'Rust',       color: '#CE422B', bg: '#FEF2F2', initials: 'Rs' },
  { name: 'Go',         color: '#00ADD8', bg: '#F0FDFF', initials: 'Go' },
  { name: 'C++',        color: '#00599C', bg: '#EFF6FF', initials: 'C+' },
  { name: 'Java',       color: '#F8981D', bg: '#FFF7ED', initials: 'Jv' },
  { name: 'C#',         color: '#68217A', bg: '#FAF5FF', initials: 'C#' },
  { name: 'Swift',      color: '#FA7343', bg: '#FFF7ED', initials: 'Sw' },
  { name: 'Kotlin',     color: '#7F52FF', bg: '#FAF5FF', initials: 'Kt' },
  { name: 'PHP',        color: '#777BB4', bg: '#F5F3FF', initials: 'PHP' },
  { name: 'Ruby',       color: '#CC342D', bg: '#FEF2F2', initials: 'Rb' },
  { name: 'SQL',        color: '#336791', bg: '#EFF6FF', initials: 'SQL' },
  { name: 'React',      color: '#61DAFB', bg: '#F0FDFF', initials: 'Re' },
  { name: 'Next.js',    color: '#000000', bg: '#F8FAFC', initials: 'N'  },
  { name: 'Node.js',    color: '#339933', bg: '#F0FDF4', initials: 'No' },
  { name: 'Vue.js',     color: '#4FC08D', bg: '#F0FDF4', initials: 'Vu' },
  { name: 'Tailwind CSS', color: '#06B6D4', bg: '#F0FDFF', initials: 'TW' },
  { name: 'Docker',     color: '#2496ED', bg: '#EFF6FF', initials: 'Dk' },
  { name: 'PostgreSQL', color: '#336791', bg: '#EFF6FF', initials: 'PG' },
  { name: 'MongoDB',    color: '#47A248', bg: '#F0FDF4', initials: 'Mg' },
  { name: 'Redis',      color: '#DC382D', bg: '#FEF2F2', initials: 'Rd' },
  { name: 'GraphQL',    color: '#E10098', bg: '#FDF2F8', initials: 'GQ' },
  { name: 'Express.js', color: '#000000', bg: '#F8FAFC', initials: 'Ex' },
];

const PROGRAMMING_LANGUAGES = TECH_PRESETS.map(t => t.name);

// ─── Sidebar ──────────────────────────────────────────────────────────────────
function Sidebar({ step }: { step: number }) {
  return (
    <aside className="hidden lg:flex flex-col w-56 xl:w-64 shrink-0 py-8 px-4">
      <nav className="space-y-1.5">
        {STEPS.map(({ n, label, sub }) => {
          const done    = n < step;
          const active  = n === step;
          const pending = n > step;
          return (
            <div
              key={n}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl transition-all ${
                active  ? 'bg-blue-50 border border-blue-100'  :
                done    ? 'opacity-70'                         :
                          'opacity-40'
              }`}
            >
              {/* Step circle */}
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                  done   ? 'bg-[#2563EB] text-white'      :
                  active ? 'bg-[#2563EB] text-white'      :
                           'bg-slate-200 text-slate-500'
                }`}
              >
                {done ? <Check className="w-3.5 h-3.5" /> : n}
              </div>
              <div>
                <p className={`text-sm font-semibold leading-tight ${active ? 'text-[#2563EB]' : 'text-slate-700'}`}>
                  {label}
                </p>
                <p className="text-[11px] text-slate-400 leading-tight mt-0.5">{sub}</p>
              </div>
            </div>
          );
        })}
      </nav>

      {/* Help box */}
      <div className="mt-auto pt-8">
        <div className="flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-2xl">
          <AlertCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-slate-700">Need help?</p>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
              You can always update these settings later from your profile.
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}

// ─── Progress bar dots ────────────────────────────────────────────────────────
function StepProgress({ step, total }: { step: number; total: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-slate-500 font-medium">Step {step} of {total}</span>
      <div className="flex items-center gap-1.5 ml-1">
        {Array.from({ length: total }).map((_, i) => (
          <div
            key={i}
            className={`h-2 rounded-full transition-all duration-300 ${
              i < step
                ? i === step - 1
                  ? 'w-6 bg-[#2563EB]'   // current step — slightly wider
                  : 'w-3 bg-[#2563EB]'   // completed
                : 'w-3 bg-slate-200'     // upcoming
            }`}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Profile preview card (right panel) ──────────────────────────────────────
function ProfilePreview({
  displayName,
  username,
  email,
  avatarUrl,
  isSystemAvatar,
  isShuffling,
  headline,
  selectedInterests,
  selectedLanguages,
}: {
  displayName: string;
  username: string;
  email?: string;
  avatarUrl: string;
  isSystemAvatar: boolean;
  isShuffling: boolean;
  headline?: string;
  selectedInterests?: string[];
  selectedLanguages?: string[];
}) {
  return (
    <aside className="hidden xl:flex flex-col w-72 2xl:w-80 shrink-0 py-8">
      <div className="sticky top-24 space-y-4">
        {/* Header */}
        <div className="flex items-center gap-2 text-slate-500">
          <Eye className="w-4 h-4" />
          <span className="text-sm font-semibold">Live Profile Preview</span>
        </div>
        <p className="text-xs text-slate-400 -mt-2">This is how your profile will look to others.</p>

        {/* Card */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          {/* Banner gradient */}
          <div className="h-24 bg-gradient-to-br from-blue-300 via-indigo-400 to-purple-400" />

          {/* Avatar */}
          <div className="px-4 pb-4">
            <div className="relative -mt-10 w-16 h-16 rounded-full border-4 border-white bg-white overflow-hidden shadow-md">
              <img
                src={avatarUrl}
                alt="Avatar"
                suppressHydrationWarning
                className={`w-full h-full object-cover transition-all duration-200 ${isShuffling ? 'opacity-40 scale-90' : ''}`}
              />
              <div className="absolute bottom-0.5 right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
            </div>

            <h3 className="mt-2 text-base font-bold text-slate-900">{displayName || 'Your Name'}</h3>
            <p className="text-xs text-[#2563EB] font-medium">@{username || 'handle'}</p>
            {email && <p className="text-[11px] text-slate-400 mt-0.5 truncate">{email}</p>}
            <div className="mt-2 inline-flex px-2.5 py-1 bg-slate-100 rounded-full text-[11px] text-slate-500 font-medium">
              {isSystemAvatar ? 'System Avatar (Auto)' : 'Custom Developer Avatar'}
            </div>

            {headline && (
              <p className="mt-2 text-xs text-slate-500 leading-relaxed">{headline}</p>
            )}

            {/* Stats */}
            <div className="mt-3 grid grid-cols-4 gap-1 pt-3 border-t border-slate-100">
              {['Projects', 'Tasks', 'Roadmaps', 'Teams'].map(s => (
                <div key={s} className="text-center">
                  <div className="text-sm font-bold text-[#2563EB]">0</div>
                  <div className="text-[10px] text-slate-400">{s}</div>
                </div>
              ))}
            </div>

            {/* About */}
            <div className="mt-3 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                <User className="w-3.5 h-3.5" />
                About
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {selectedInterests && selectedInterests.length > 0
                  ? `Interested in ${selectedInterests.slice(0, 2).map(id => INTEREST_OPTIONS.find(o => o.id === id)?.name).join(', ')}${selectedInterests.length > 2 ? ` +${selectedInterests.length - 2} more` : ''}`
                  : 'Your bio will appear here once you add it in your profile settings.'}
              </p>
            </div>

            {/* Social icons */}
            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
              {[Linkedin, Github, Twitter, Globe, LinkIcon].map((Icon, i) => (
                <div key={i} className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-400">
                  <Icon className="w-3.5 h-3.5" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tech stack preview (step 3) */}
        {selectedLanguages && selectedLanguages.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <Code2 className="w-4 h-4 text-[#2563EB]" />
              <span className="text-sm font-semibold text-slate-700">Your Tech Stack</span>
            </div>
            <p className="text-[11px] text-slate-400 mb-3 leading-snug">
              These are the technologies you'll be known for and can be matched with relevant projects.
            </p>
            <div className="space-y-2">
              {selectedLanguages.slice(0, 4).map(lang => {
                const preset = TECH_PRESETS.find(p => p.name === lang);
                return (
                  <div key={lang} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-bold"
                        style={{ background: preset?.bg || '#F8FAFC', color: preset?.color || '#374151' }}
                      >
                        {preset?.initials ?? lang.slice(0, 2)}
                      </div>
                      <span className="text-xs font-medium text-slate-700">{lang}</span>
                    </div>
                    <X className="w-3.5 h-3.5 text-slate-300" />
                  </div>
                );
              })}
              {selectedLanguages.length > 4 && (
                <p className="text-[11px] text-slate-400">+{selectedLanguages.length - 4} more</p>
              )}
            </div>
            <div className="mt-3 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-1.5 p-2 bg-blue-50 rounded-xl">
                <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
                <div>
                  <p className="text-[11px] font-semibold text-[#2563EB]">Why this matters?</p>
                  <p className="text-[10px] text-blue-600/70 leading-snug">
                    Your tech stack helps us match you with the right projects, teams and opportunities across Klyro.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function OnboardingPage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  const [step, setStep] = useState(1);
  const totalSteps = 5;

  // Step 1
  const [displayName, setDisplayName]         = useState('');
  const [username, setUsername]               = useState('');
  const [selectedPreset, setSelectedPreset]   = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl]             = useState<string>(SYSTEM_AVATARS[0]);
  const [isSystemAvatar, setIsSystemAvatar]   = useState<boolean>(true);
  const [isShufflingAvatar, setIsShufflingAvatar] = useState<boolean>(false);
  const [usernameStatus, setUsernameStatus]   = useState<{ checking: boolean; available?: boolean; reason?: string }>({ checking: false });
  const [interestSearch, setInterestSearch]   = useState('');

  // Step 2
  const [selectedInterests, setSelectedInterests] = useState<string[]>(['frontend', 'backend']);

  // Step 3
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(['TypeScript', 'React', 'Next.js']);
  const [customLanguage, setCustomLanguage]       = useState('');
  const [techSearch, setTechSearch]               = useState('');

  // Step 4 — Preferences
  const [headline, setHeadline]   = useState('');
  const [bio, setBio]             = useState('');
  const [location, setLocation]   = useState('');
  const [website, setWebsite]     = useState('');
  const [profileVisibility, setProfileVisibility] = useState<'public' | 'private'>('public');
  const [emailNotifications, setEmailNotifications] = useState(true);

  // Step 5 — Workspace / Complete
  const [workspaceName, setWorkspaceName]           = useState('');
  const [createStarterProject, setCreateStarterProject] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError]   = useState<string | null>(null);

  // Hydrate avatar on client
  useEffect(() => {
    if (!user?.avatarUrl && !selectedPreset) setAvatarUrl(getRandomSystemAvatar());
  }, []);

  // Prefill from auth user
  useEffect(() => {
    if (user) {
      if (user.name && !displayName) setDisplayName(user.name);
      if (user.username && !username && !user.username.startsWith('user_')) {
        setUsername(user.username);
      } else if (user.name && !username) {
        setUsername(user.name.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 15));
      }
      if (user.avatarUrl) {
        setAvatarUrl(user.avatarUrl);
        if (AVATAR_PRESETS.includes(user.avatarUrl)) {
          setSelectedPreset(user.avatarUrl);
          setIsSystemAvatar(false);
        }
      }
      if (!workspaceName && user.name) setWorkspaceName(`${user.name}'s Workspace`);
    }
  }, [user]);

  // Username availability check
  const checkUsername = useCallback(async (val: string) => {
    if (!val || val.length < 3) {
      setUsernameStatus({ checking: false, available: false, reason: 'Must be at least 3 characters' });
      return;
    }
    setUsernameStatus({ checking: true });
    try {
      const res  = await fetch(`/api/auth/check-username?username=${encodeURIComponent(val)}`);
      const data = await res.json();
      setUsernameStatus({ checking: false, available: Boolean(data.available), reason: data.reason });
    } catch {
      setUsernameStatus({ checking: false, available: false, reason: 'Failed to verify availability' });
    }
  }, []);

  useEffect(() => {
    if (!username) return;
    const t = setTimeout(() => checkUsername(username), 350);
    return () => clearTimeout(t);
  }, [username, checkUsername]);

  const handleSelectPreset = (url: string) => {
    setSelectedPreset(url);
    setAvatarUrl(url);
    setIsSystemAvatar(false);
  };

  const handleShuffle = () => {
    if (isShufflingAvatar) return;
    setIsShufflingAvatar(true);
    setTimeout(() => {
      let next = getRandomSystemAvatar();
      if (SYSTEM_AVATARS.length > 1 && next === avatarUrl) {
        const rest = SYSTEM_AVATARS.filter(a => a !== avatarUrl);
        next = rest[Math.floor(Math.random() * rest.length)];
      }
      setAvatarUrl(next);
      setSelectedPreset(null);
      setIsSystemAvatar(true);
      setIsShufflingAvatar(false);
    }, 350);
  };

  const toggleInterest  = (id: string)   => setSelectedInterests(p => p.includes(id)   ? p.filter(x => x !== id)   : [...p, id]);
  const toggleLanguage  = (lang: string) => setSelectedLanguages(p  => p.includes(lang) ? p.filter(x => x !== lang) : [...p, lang]);

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const t = customLanguage.trim();
    if (!t) return;
    if (!selectedLanguages.includes(t)) setSelectedLanguages(p => [...p, t]);
    setCustomLanguage('');
  };

  const handleNext = () => {
    if (step === 1) {
      if (!displayName.trim()) { setSubmitError('Please enter your display name.'); return; }
      if (!username.trim() || !usernameStatus.available) { setSubmitError('Please choose a valid and available username.'); return; }
    }
    setSubmitError(null);
    setStep(s => Math.min(s + 1, totalSteps));
  };

  const handleBack = () => { setSubmitError(null); setStep(s => Math.max(s - 1, 1)); };

  const handleSkip = (cur: number) => {
    setSubmitError(null);
    if (cur < totalSteps) setStep(cur + 1);
    else handleFinish(true);
  };

  const handleFinish = async (skipped = false) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const finalWorkspace = skipped
        ? `${displayName.trim() || 'My'}'s Workspace`
        : workspaceName.trim() || `${displayName.trim() || 'My'}'s Workspace`;

      const payload = {
        username: username.toLowerCase().trim(),
        name: displayName.trim(),
        interests: selectedInterests,
        skills: selectedLanguages,
        headline: skipped ? '' : headline.trim(),
        bio: skipped ? '' : bio.trim(),
        avatarUrl,
        location: skipped ? '' : location.trim(),
        website: skipped ? '' : website.trim(),
        workspaceName: finalWorkspace,
        createDefaultProject: skipped ? true : createStarterProject,
      };

      const res  = await fetch('/api/onboarding', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) { setSubmitError(data.error || 'Failed to complete onboarding'); setIsSubmitting(false); return; }
      await refreshUser();
      router.push('/workspace');
    } catch (err: any) {
      setSubmitError(err.message || 'An unexpected error occurred');
      setIsSubmitting(false);
    }
  };

  // Filtered lists for search
  const filteredInterests = INTEREST_OPTIONS.filter(o =>
    !interestSearch || o.name.toLowerCase().includes(interestSearch.toLowerCase())
  );
  const filteredTech = TECH_PRESETS.filter(t =>
    !techSearch || t.name.toLowerCase().includes(techSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans flex flex-col">

      {/* ── Navbar ── */}
      <header className="h-16 border-b border-[#EDF1F7] bg-white sticky top-0 z-20 px-6 flex items-center justify-between">
        <Link href="/" className="flex items-center">
          <Logo size="sm" theme="light" showTagline={false} />
        </Link>
        <StepProgress step={step} total={totalSteps} />
      </header>

      {/* ── Body ── */}
      <div className="flex flex-1 max-w-[1400px] w-full mx-auto px-4 gap-6 xl:gap-8 py-6">

        {/* Left: Step sidebar */}
        <Sidebar step={step} />

        {/* Centre: Main content */}
        <main className="flex-1 min-w-0">
          {submitError && (
            <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="bg-white border border-[#EDF1F7] rounded-2xl shadow-sm overflow-hidden">

            {/* ════════════════════════════════════ STEP 1 ══ */}
            {step === 1 && (
              <div className="p-6 md:p-8 space-y-6">
                {/* Badge + headline */}
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#2563EB] border border-blue-100 mb-3">
                    <User className="w-3.5 h-3.5" /> Profile Setup
                  </span>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    Let&apos;s set up your profile
                  </h2>
                  <p className="text-sm text-slate-500 mt-1.5">
                    Tell us about yourself. This will help others get to know you and collaborate with you on Klyro.
                  </p>
                </div>

                {/* Display name */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
                    <User className="w-4 h-4 text-slate-400" /> Display Name
                  </label>
                  <input
                    type="text"
                    placeholder="Mohammed Fareed"
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                    className="w-full border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition bg-white"
                  />
                </div>

                {/* Username */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
                    <span className="text-slate-400 font-mono">@</span> Unique Username
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="mohfareedtest1_4220"
                      value={username}
                      onChange={e => setUsername(e.target.value.toLowerCase().trim())}
                      className="w-full border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl px-4 py-3 pr-10 text-sm text-slate-900 placeholder-slate-400 transition bg-white"
                    />
                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                      {usernameStatus.checking   ? <Loader2 className="w-4 h-4 animate-spin text-slate-400" /> :
                       usernameStatus.available  ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> :
                       username.length >= 3       ? <AlertCircle className="w-4 h-4 text-rose-500" /> : null}
                    </div>
                  </div>
                  {username.length > 0 && (
                    <p className={`text-xs mt-1.5 font-medium flex items-center gap-1 ${usernameStatus.available ? 'text-emerald-600' : 'text-rose-500'}`}>
                      {usernameStatus.checking
                        ? 'Checking...'
                        : usernameStatus.available
                        ? <><CheckCircle2 className="w-3.5 h-3.5" /> @{username} is available</>
                        : usernameStatus.reason || 'Handle unavailable'}
                    </p>
                  )}
                </div>

                {/* Email (read-only) */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
                    <span className="text-slate-400">✉</span> Account Email
                  </label>
                  <input
                    type="text"
                    disabled
                    value={user?.email || ''}
                    placeholder="your@email.com"
                    className="w-full bg-slate-50 border border-slate-200 text-slate-500 rounded-xl px-4 py-3 text-sm cursor-not-allowed"
                  />
                  <p className="text-xs text-slate-400 mt-1.5">Personal or work email linked to your account.</p>
                </div>

                {/* Avatar picker */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-1">
                    Choose an Avatar
                  </label>
                  <p className="text-xs text-slate-400 mb-3">30 developer avatars available, or skip to get a system icon.</p>

                  {/* Grid */}
                  <div className="border border-slate-200 rounded-2xl p-3 bg-slate-50/50 max-h-52 overflow-y-auto">
                    <div className="grid grid-cols-10 gap-2">
                      {AVATAR_PRESETS.map((url, i) => {
                        const sel = selectedPreset === url;
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleSelectPreset(url)}
                            className={`relative aspect-square rounded-full overflow-hidden border-2 transition hover:scale-105 ${
                              sel ? 'border-[#2563EB] ring-2 ring-blue-200 scale-105' : 'border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <img src={url} alt={`Avatar ${i + 1}`} className="w-full h-full object-cover" loading="lazy" />
                            {sel && (
                              <span className="absolute inset-0 bg-[#2563EB]/20 flex items-center justify-center">
                                <Check className="w-3 h-3 text-white drop-shadow" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* System avatar bar */}
                  <div className="mt-2 flex items-center justify-between px-3.5 py-2.5 bg-slate-100/80 border border-slate-200 rounded-2xl">
                    <div className="flex items-center gap-2.5">
                      <div className="relative w-6 h-6 rounded-full overflow-hidden border border-slate-300 bg-white shrink-0">
                        <img
                          src={avatarUrl}
                          alt="System avatar"
                          suppressHydrationWarning
                          className={`w-full h-full object-cover transition-opacity duration-200 ${isShufflingAvatar ? 'opacity-40' : ''}`}
                        />
                      </div>
                      <span className="text-xs text-slate-600">
                        System icon auto-assigned{' '}
                        <span className="text-slate-400">(avatar will be generated if not selected)</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleShuffle}
                      disabled={isShufflingAvatar}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-[#2563EB] font-semibold text-xs transition disabled:opacity-60"
                    >
                      {isShufflingAvatar ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Shuffle className="w-3.5 h-3.5" />}
                      <span>{isShufflingAvatar ? 'Shuffling...' : 'Shuffle Icon'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ════════════════════════════════════ STEP 2 ══ */}
            {step === 2 && (
              <div className="p-6 md:p-8 space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#2563EB] border border-blue-100 mb-3">
                      <Compass className="w-3.5 h-3.5" /> Specializations
                    </span>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                      What are your engineering interests?
                    </h2>
                    <p className="text-sm text-slate-500 mt-1.5">
                      Select the engineering domains and topics you love working on. This customizes your feed and project suggestions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSkip(2)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition shrink-0 mt-1"
                  >
                    <span>Skip</span> <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Search */}
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search for a domain or topic..."
                    value={interestSearch}
                    onChange={e => setInterestSearch(e.target.value)}
                    className="w-full border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition bg-white"
                  />
                </div>

                {/* Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredInterests.map(item => {
                    const sel  = selectedInterests.includes(item.id);
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleInterest(item.id)}
                        className={`relative p-4 rounded-2xl text-left border transition-all ${
                          sel
                            ? 'bg-[#EFF6FF] border-[#2563EB] shadow-[0_2px_10px_rgba(37,99,235,0.1)]'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {sel && (
                          <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-[#2563EB] flex items-center justify-center">
                            <Check className="w-3 h-3 text-white" />
                          </div>
                        )}
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${sel ? 'bg-[#2563EB]' : 'bg-slate-100'}`}>
                          <Icon className={`w-5 h-5 ${sel ? 'text-white' : 'text-slate-600'}`} />
                        </div>
                        <p className="text-sm font-bold text-slate-900 leading-tight">{item.name}</p>
                        <p className="text-xs text-slate-500 mt-1 leading-snug">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Footer summary */}
                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">Selected: {selectedInterests.length} areas</span>
                    {selectedInterests.length > 0 && (
                      <div className="flex gap-1.5 flex-wrap">
                        {selectedInterests.map(id => {
                          const o = INTEREST_OPTIONS.find(x => x.id === id);
                          return o ? (
                            <span key={id} className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-[#2563EB] border border-blue-200 rounded-full text-[11px] font-medium">
                              {o.name}
                              <button type="button" onClick={() => toggleInterest(id)} className="hover:text-rose-500"><X className="w-3 h-3" /></button>
                            </span>
                          ) : null;
                        })}
                      </div>
                    )}
                  </div>
                  {selectedInterests.length > 0 && (
                    <button type="button" onClick={() => setSelectedInterests([])} className="text-slate-400 hover:text-rose-500 transition">
                      Clear all
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ════════════════════════════════════ STEP 3 ══ */}
            {step === 3 && (
              <div className="p-6 md:p-8 space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#2563EB] border border-blue-100 mb-3">
                      <Code2 className="w-3.5 h-3.5" /> Tech Stack
                    </span>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                      Select your programming languages & frameworks
                    </h2>
                    <p className="text-sm text-slate-500 mt-1.5">
                      Tag the languages you write in daily. You can click on presets or type your own custom tools.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSkip(3)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition shrink-0 mt-1"
                  >
                    <span>Skip</span> <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Search + Add */}
                <form onSubmit={handleAddCustom} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Add custom language or tool (e.g. Bun, Elixir, Kafka)..."
                      value={customLanguage || techSearch}
                      onChange={e => {
                        const v = e.target.value;
                        setCustomLanguage(v);
                        setTechSearch(v);
                      }}
                      className="w-full border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-sm font-semibold transition"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </form>

                {/* Popular presets label */}
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Popular Presets</p>
                  <div className="flex flex-wrap gap-2">
                    {filteredTech.map(t => {
                      const sel = selectedLanguages.includes(t.name);
                      return (
                        <button
                          key={t.name}
                          type="button"
                          onClick={() => toggleLanguage(t.name)}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-sm font-semibold transition ${
                            sel
                              ? 'border-[#2563EB] text-[#2563EB] bg-blue-50'
                              : 'border-slate-200 text-slate-700 bg-white hover:border-slate-300'
                          }`}
                        >
                          <span
                            className="w-5 h-5 rounded-md text-[9px] font-bold flex items-center justify-center shrink-0"
                            style={{ background: t.bg, color: t.color }}
                          >
                            {t.initials}
                          </span>
                          {t.name}
                          {sel && <Check className="w-3.5 h-3.5 text-[#2563EB]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom tags */}
                {selectedLanguages.some(l => !PROGRAMMING_LANGUAGES.includes(l)) && (
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Custom Added</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedLanguages.filter(l => !PROGRAMMING_LANGUAGES.includes(l)).map(l => (
                        <span key={l} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 text-[#2563EB] text-xs font-semibold border border-blue-200">
                          {l}
                          <button type="button" onClick={() => toggleLanguage(l)} className="hover:text-rose-500"><X className="w-3 h-3" /></button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Selected summary */}
                <div className="pt-1 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-slate-700">
                      Selected Technologies <span className="text-slate-400 font-normal">· {selectedLanguages.length} technologies</span>
                    </span>
                    {selectedLanguages.length > 0 && (
                      <button type="button" onClick={() => setSelectedLanguages([])} className="text-xs text-slate-400 hover:text-rose-500 flex items-center gap-1 transition">
                        <X className="w-3.5 h-3.5" /> Clear all
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedLanguages.map(l => {
                      const t = TECH_PRESETS.find(p => p.name === l);
                      return (
                        <span key={l} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                          {t && (
                            <span className="w-4 h-4 rounded text-[9px] font-bold flex items-center justify-center" style={{ background: t.bg, color: t.color }}>
                              {t.initials}
                            </span>
                          )}
                          {l}
                          <button type="button" onClick={() => toggleLanguage(l)} className="hover:text-rose-500 ml-0.5"><X className="w-3 h-3" /></button>
                        </span>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-400 mt-2">Optional — you can skip or update anytime</p>
                </div>
              </div>
            )}

            {/* ════════════════════════════════════ STEP 4 ══ */}
            {step === 4 && (
              <div className="p-6 md:p-8 space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#2563EB] border border-blue-100 mb-3">
                      <Sparkles className="w-3.5 h-3.5" /> Preferences
                    </span>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                      Privacy & notifications
                    </h2>
                    <p className="text-sm text-slate-500 mt-1.5">
                      Control how your profile appears and how Klyro communicates with you. Everything can be changed later.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSkip(4)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition shrink-0 mt-1"
                  >
                    <span>Skip</span> <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Profile bio */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Headline</label>
                    <input
                      type="text"
                      placeholder="e.g. Senior Software Engineer @ Acme"
                      value={headline}
                      onChange={e => setHeadline(e.target.value)}
                      maxLength={120}
                      className="w-full border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition bg-white"
                    />
                    <div className="text-[11px] text-slate-400 text-right mt-1">{headline.length}/120</div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Location</label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="e.g. San Francisco, CA or Remote"
                        value={location}
                        onChange={e => setLocation(e.target.value)}
                        className="w-full border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition bg-white"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Short Bio</label>
                  <textarea
                    rows={3}
                    placeholder="Briefly describe what you're working on or interested in..."
                    value={bio}
                    onChange={e => setBio(e.target.value)}
                    maxLength={300}
                    className="w-full border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition resize-none bg-white"
                  />
                  <div className="text-[11px] text-slate-400 text-right mt-1">{bio.length}/300</div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Website / Portfolio / GitHub</label>
                  <div className="relative">
                    <Globe className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="url"
                      placeholder="https://github.com/..."
                      value={website}
                      onChange={e => setWebsite(e.target.value)}
                      className="w-full border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition bg-white"
                    />
                  </div>
                </div>

                {/* Profile visibility */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-3">Profile Visibility</label>
                  <div className="grid grid-cols-2 gap-3">
                    {(['public', 'private'] as const).map(v => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setProfileVisibility(v)}
                        className={`p-4 rounded-2xl border text-left transition-all ${
                          profileVisibility === v
                            ? 'border-[#2563EB] bg-blue-50'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <Globe className={`w-5 h-5 ${profileVisibility === v ? 'text-[#2563EB]' : 'text-slate-400'}`} />
                          {profileVisibility === v && <Check className="w-4 h-4 text-[#2563EB]" />}
                        </div>
                        <p className="text-sm font-bold text-slate-900 capitalize">{v}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {v === 'public' ? 'Anyone can view your profile and projects' : 'Only people you follow can see your profile'}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Email notifications */}
                <div
                  className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-2xl cursor-pointer"
                  onClick={() => setEmailNotifications(v => !v)}
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Email Notifications</p>
                    <p className="text-xs text-slate-500 mt-0.5">Receive updates about your projects, tasks and team activity</p>
                  </div>
                  <div className={`w-11 h-6 rounded-full flex items-center transition-colors px-0.5 ${emailNotifications ? 'bg-[#2563EB]' : 'bg-slate-200'}`}>
                    <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${emailNotifications ? 'translate-x-5' : 'translate-x-0'}`} />
                  </div>
                </div>
              </div>
            )}

            {/* ════════════════════════════════════ STEP 5 ══ */}
            {step === 5 && (
              <div className="p-6 md:p-8 space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-3">
                      <Rocket className="w-3.5 h-3.5" /> Almost there!
                    </span>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                      You&apos;re all set — launch your workspace
                    </h2>
                    <p className="text-sm text-slate-500 mt-1.5">
                      Your workspace is where your teams, projects, tasks, roadmaps and meetings come together.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSkip(5)}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition shrink-0 mt-1 disabled:opacity-60"
                  >
                    <span>Skip</span> <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Workspace name */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Workspace Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Acme Engineering or Fareed's Workspace"
                    value={workspaceName}
                    onChange={e => setWorkspaceName(e.target.value)}
                    className="w-full border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition bg-white"
                  />
                </div>

                {/* Starter project toggle */}
                <div
                  className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-2xl cursor-pointer"
                  onClick={() => setCreateStarterProject(v => !v)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-[#2563EB] shrink-0">
                      <FolderKanban className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">Create Starter Project</p>
                      <p className="text-xs text-slate-500 mt-0.5">Includes sample Kanban tasks, roadmap milestones, and team channels.</p>
                    </div>
                  </div>
                  <div className={`w-11 h-6 rounded-full flex items-center transition-colors px-0.5 shrink-0 ${createStarterProject ? 'bg-[#2563EB]' : 'bg-slate-200'}`}>
                    <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${createStarterProject ? 'translate-x-5' : 'translate-x-0'}`} />
                  </div>
                </div>

                {/* Summary card */}
                <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" /> You&apos;re all set!
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-3 bg-white/70 rounded-xl border border-emerald-100">
                      <p className="text-emerald-600 font-semibold mb-0.5">Handle</p>
                      <p className="text-slate-700 font-bold">@{username || 'handle'}</p>
                    </div>
                    <div className="p-3 bg-white/70 rounded-xl border border-emerald-100">
                      <p className="text-emerald-600 font-semibold mb-0.5">Specializations</p>
                      <p className="text-slate-700 font-bold">{selectedInterests.length} selected</p>
                    </div>
                    <div className="p-3 bg-white/70 rounded-xl border border-emerald-100">
                      <p className="text-emerald-600 font-semibold mb-0.5">Tech Stack</p>
                      <p className="text-slate-700 font-bold">{selectedLanguages.length > 0 ? `${selectedLanguages.length} technologies` : 'General'}</p>
                    </div>
                    <div className="p-3 bg-white/70 rounded-xl border border-emerald-100">
                      <p className="text-emerald-600 font-semibold mb-0.5">Workspace</p>
                      <p className="text-slate-700 font-bold truncate">{workspaceName || `${displayName || 'My'}'s Workspace`}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Navigation footer ── */}
            <div className="px-6 md:px-8 py-5 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-white transition bg-white"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
              ) : <div />}

              <div className="flex items-center gap-2">
                {step >= 2 && step <= 4 && (
                  <button
                    type="button"
                    onClick={() => handleSkip(step)}
                    disabled={isSubmitting}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:text-slate-800 hover:bg-white transition"
                  >
                    Skip this step
                  </button>
                )}

                {step < totalSteps ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold shadow-[0_4px_12px_rgba(37,99,235,0.25)] transition"
                  >
                    Next <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleFinish(false)}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-semibold shadow-[0_4px_16px_rgba(37,99,235,0.3)] transition"
                  >
                    {isSubmitting ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> Setting up...</>
                    ) : (
                      <><Rocket className="w-4 h-4" /> Finish & Launch Workspace</>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </main>

        {/* Right: Profile preview */}
        <ProfilePreview
          displayName={displayName}
          username={username}
          email={user?.email}
          avatarUrl={avatarUrl}
          isSystemAvatar={isSystemAvatar}
          isShuffling={isShufflingAvatar}
          headline={headline}
          selectedInterests={selectedInterests}
          selectedLanguages={step >= 3 ? selectedLanguages : undefined}
        />
      </div>
    </div>
  );
}
