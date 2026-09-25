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
  FolderKanban,
  Globe,
  Laptop,
  Layers,
  Loader2,
  MapPin,
  Plus,
  Rocket,
  Shield,
  Shuffle,
  Sparkles,
  Terminal,
  User,
  X,
  AlertCircle,
} from 'lucide-react';

// 30 developer avatar choices extracted from User Interface/Avatars (system-avatar.png excluded)
const AVATAR_PRESETS = Array.from({ length: 30 }, (_, i) => `/avatars/avatar-${i + 1}.png`);

// 10 system avatar choices reserved exclusively for automatic fallback when avatar setup is skipped
const SYSTEM_AVATARS = Array.from({ length: 10 }, (_, i) => `/avatars/system-${i + 1}.png`);

function getRandomSystemAvatar(): string {
  const randomIndex = Math.floor(Math.random() * SYSTEM_AVATARS.length);
  return SYSTEM_AVATARS[randomIndex];
}

const INTEREST_OPTIONS = [
  { id: 'frontend', name: 'Frontend Architecture', icon: Laptop, desc: 'Next.js, React, UI performance & state' },
  { id: 'backend', name: 'Backend Systems & APIs', icon: Layers, desc: 'Microservices, database design, REST & gRPC' },
  { id: 'ai', name: 'AI & LLM Engineering', icon: Sparkles, desc: 'Prompting, agents, RAG & local models' },
  { id: 'devops', name: 'DevOps & Cloud CI/CD', icon: Terminal, desc: 'Docker, Kubernetes, GitHub Actions, AWS' },
  { id: 'mobile', name: 'Mobile App Development', icon: Code2, desc: 'React Native, Flutter, Swift & Kotlin' },
  { id: 'system_design', name: 'System Design & High Scale', icon: FolderKanban, desc: 'Distributed caching, queues & event streams' },
  { id: 'opensource', name: 'Open Source Software', icon: Globe, desc: 'Contributing, community projects & packages' },
  { id: 'security', name: 'Cybersecurity & Auth', icon: Shield, desc: 'OAuth, encryption, penetration testing' },
  { id: 'devtools', name: 'Developer Tooling', icon: Compass, desc: 'CLIs, build systems, Turborepo & linters' },
];

const PROGRAMMING_LANGUAGES = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Rust',
  'Go',
  'C++',
  'Java',
  'C#',
  'Swift',
  'Kotlin',
  'PHP',
  'Ruby',
  'SQL',
  'React',
  'Next.js',
  'Node.js',
  'Vue.js',
  'Tailwind CSS',
  'Docker',
  'PostgreSQL',
  'MongoDB',
  'Redis',
  'GraphQL',
];

export default function OnboardingPage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  const [step, setStep] = useState(1);
  const totalSteps = 5;

  // Step 1: Identity & Avatar
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  // Deterministic initial avatar for SSR hydration match; randomized on client mount
  const [avatarUrl, setAvatarUrl] = useState<string>(SYSTEM_AVATARS[0]);
  const [isSystemAvatar, setIsSystemAvatar] = useState<boolean>(true);
  const [isShufflingAvatar, setIsShufflingAvatar] = useState<boolean>(false);

  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available?: boolean;
    reason?: string;
  }>({ checking: false });

  // Step 2: Interests
  const [selectedInterests, setSelectedInterests] = useState<string[]>(['frontend', 'backend']);

  // Step 3: Languages & Stacks
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(['TypeScript', 'React', 'Node.js']);
  const [customLanguage, setCustomLanguage] = useState('');

  // Step 4: Profile Details
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');

  // Step 5: Workspace
  const [workspaceName, setWorkspaceName] = useState('');
  const [createStarterProject, setCreateStarterProject] = useState(true);

  // Submitting state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Randomize initial avatar on client mount once hydrated
  useEffect(() => {
    if (!user?.avatarUrl && !selectedPreset) {
      setAvatarUrl(getRandomSystemAvatar());
    }
  }, []);

  // Prefill initial data from authenticated user if available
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
        } else {
          setIsSystemAvatar(true);
        }
      }
      if (!workspaceName && user.name) {
        setWorkspaceName(`${user.name}'s Workspace`);
      }
    }
  }, [user]);

  // Debounced username availability check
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
    const timer = setTimeout(() => {
      checkUsername(username);
    }, 350);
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
      // Pick a random system avatar, ensuring a different one if possible
      let nextAvatar = getRandomSystemAvatar();
      if (SYSTEM_AVATARS.length > 1 && nextAvatar === avatarUrl) {
        const remaining = SYSTEM_AVATARS.filter((a) => a !== avatarUrl);
        nextAvatar = remaining[Math.floor(Math.random() * remaining.length)];
      }
      setAvatarUrl(nextAvatar);
      setSelectedPreset(null);
      setIsSystemAvatar(true);
      setIsShufflingAvatar(false);
    }, 350);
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
    if (!customLanguage.trim()) return;
    const trimmed = customLanguage.trim();
    if (!selectedLanguages.includes(trimmed)) {
      setSelectedLanguages((prev) => [...prev, trimmed]);
    }
    setCustomLanguage('');
  };

  const handleNext = () => {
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

    setSubmitError(null);
    setStep((s) => Math.min(s + 1, totalSteps));
  };

  const handleSkipStep = (currentStep: number) => {
    setSubmitError(null);
    if (currentStep === 2) {
      // Skip interests
      setStep(3);
    } else if (currentStep === 3) {
      // Skip tech stack
      setStep(4);
    } else if (currentStep === 4) {
      // Skip profile polish
      setStep(5);
    } else if (currentStep === 5) {
      // Skip workspace setup -> launch defaults
      handleFinishOnboarding(true);
    }
  };

  const handleBack = () => {
    setSubmitError(null);
    setStep((s) => Math.max(s - 1, 1));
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
      };

      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Failed to complete onboarding');
        setIsSubmitting(false);
        return;
      }

      await refreshUser();
      router.push('/workspace');
    } catch (err: any) {
      setSubmitError(err.message || 'An unexpected error occurred');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans flex flex-col">
      {/* Top Navbar */}
      <header className="h-16 border-b border-[#EDF1F7] bg-white sticky top-0 z-20 px-6 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <Logo size="sm" theme="light" showTagline={false} />
        </Link>

        {/* Step indicator */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-500">
            Step {step} of {totalSteps}
          </span>
          <div className="w-32 bg-slate-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-[#2563EB] h-2 rounded-full transition-all duration-300"
              style={{ width: `${(step / totalSteps) * 100}%` }}
            />
          </div>
        </div>
      </header>

      {/* Main wizard container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 md:py-12 flex flex-col justify-between">
        <div className="bg-white border border-[#EDF1F7] rounded-3xl p-6 md:p-10 shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
          {submitError && (
            <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* STEP 1: IDENTITY */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#2563EB] mb-2">
                  <User className="w-3.5 h-3.5" /> Identity & Handle
                </span>
                <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                  Welcome to Klyro! Set up your developer profile.
                </h2>
                <p className="text-xs md:text-sm text-slate-500 mt-1">
                  Choose your display name, unique handle, and avatar to get identified across projects.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                {/* Inputs */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Display Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Mohammed Fareed"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-slate-900 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Unique Username
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-sm">
                        @
                      </span>
                      <input
                        type="text"
                        placeholder="hmfareed"
                        value={username}
                        onChange={(e) => setUsername(e.target.value.toLowerCase().trim())}
                        className="w-full bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] focus:bg-white focus:outline-none rounded-xl pl-8 pr-10 py-2.5 text-sm text-slate-900 transition"
                      />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        {usernameStatus.checking ? (
                          <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                        ) : usernameStatus.available ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : username.length >= 3 ? (
                          <AlertCircle className="w-4 h-4 text-rose-500" />
                        ) : null}
                      </div>
                    </div>
                    {username.length > 0 && (
                      <p
                        className={`text-[11px] mt-1.5 font-medium ${
                          usernameStatus.available ? 'text-emerald-600' : 'text-rose-500'
                        }`}
                      >
                        {usernameStatus.checking
                          ? 'Checking handle availability...'
                          : usernameStatus.available
                          ? `✓ @${username} is available`
                          : usernameStatus.reason || 'Handle unavailable'}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Account Email
                    </label>
                    <input
                      type="text"
                      disabled
                      value={user?.email || ''}
                      placeholder="Personal or work email"
                      className="w-full bg-[#F1F5F9] border border-[#E2E8F0] text-slate-600 rounded-xl px-3.5 py-2.5 text-xs cursor-not-allowed"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Personal or work email linked to your account.
                    </p>
                  </div>

                  {/* Avatar Picker with 30 presets and Skip/System Avatar option */}
                  <div className="space-y-2.5 pt-1">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Choose an Avatar
                      </label>
                      <p className="text-[11px] text-slate-400">
                        30 developer avatars available, or skip to get a system icon.
                      </p>
                    </div>

                    {/* Scrollable grid of 30 developer avatars */}
                    <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-2.5 max-h-48 overflow-y-auto">
                      <div className="grid grid-cols-6 sm:grid-cols-10 gap-2">
                        {AVATAR_PRESETS.map((url, i) => {
                          const isSelected = selectedPreset === url;
                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() => handleSelectPreset(url)}
                              className={`relative aspect-square rounded-full overflow-hidden border-2 transition hover:scale-105 ${
                                isSelected
                                  ? 'border-[#2563EB] ring-2 ring-blue-200 scale-105 shadow-sm'
                                  : 'border-slate-200 hover:border-slate-300 bg-white'
                              }`}
                              title={`Developer Avatar ${i + 1}`}
                            >
                              <img
                                src={url}
                                alt={`Avatar option ${i + 1}`}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                              {isSelected && (
                                <span className="absolute inset-0 bg-[#2563EB]/25 flex items-center justify-center">
                                  <Check className="w-3.5 h-3.5 text-white drop-shadow" />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {isSystemAvatar ? (
                      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-100/80 border border-slate-200 rounded-2xl text-xs text-slate-600 gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative w-6 h-6 rounded-full overflow-hidden border border-slate-300 bg-white shrink-0">
                            <img
                              src={avatarUrl}
                              alt="System avatar"
                              suppressHydrationWarning
                              className={`w-full h-full object-cover transition-opacity duration-200 ${
                                isShufflingAvatar ? 'opacity-40 scale-95' : 'opacity-100 scale-100'
                              }`}
                            />
                          </div>
                          <span className="text-[11.5px] text-slate-600 truncate">
                            System icon auto-assigned <span className="text-slate-400">(avatar step skipped)</span>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleShuffleSystemAvatar}
                          disabled={isShufflingAvatar}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 text-[#2563EB] font-semibold text-xs shadow-2xs transition disabled:opacity-60 shrink-0 cursor-pointer"
                        >
                          {isShufflingAvatar ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                              <span>Shuffling...</span>
                            </>
                          ) : (
                            <>
                              <Shuffle className="w-3.5 h-3.5 text-[#2563EB]" />
                              <span>Shuffle Icon</span>
                            </>
                          )}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-100/70 border border-slate-200 rounded-2xl text-xs text-slate-600 gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="text-[11.5px] text-slate-600 truncate">
                            Custom developer avatar selected
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleShuffleSystemAvatar}
                          disabled={isShufflingAvatar}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 text-slate-600 hover:text-[#2563EB] font-semibold text-xs shadow-2xs transition disabled:opacity-60 shrink-0 cursor-pointer"
                        >
                          {isShufflingAvatar ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                              <span>Shuffling...</span>
                            </>
                          ) : (
                            <>
                              <Shuffle className="w-3.5 h-3.5" />
                              <span>Shuffle Icon</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Card Preview */}
                <div className="bg-[#F8FAFC] border border-slate-100 rounded-2xl p-5 flex flex-col justify-center items-center text-center">
                  <div className="text-[11px] uppercase tracking-wider font-bold text-slate-400 mb-3">
                    Live Profile Preview
                  </div>
                  <div className="relative w-20 h-20 rounded-full border-2 border-white shadow-md overflow-hidden mb-3 bg-white">
                    <img
                      src={avatarUrl}
                      alt="Avatar Preview"
                      suppressHydrationWarning
                      className={`w-full h-full object-cover transition-all duration-200 ${
                        isShufflingAvatar ? 'opacity-40 scale-95' : 'opacity-100 scale-100'
                      }`}
                    />
                    {isShufflingAvatar && (
                      <div className="absolute inset-0 bg-slate-900/10 flex items-center justify-center">
                        <Loader2 className="w-6 h-6 text-[#2563EB] animate-spin" />
                      </div>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {displayName || 'Your Display Name'}
                  </h3>
                  <div className="text-xs text-[#2563EB] font-medium">
                    @{username || 'handle'}
                  </div>
                  {user?.email && (
                    <div className="text-[11px] text-slate-500 mt-1 truncate max-w-[200px]">
                      {user.email}
                    </div>
                  )}
                  <div className="mt-3 px-3 py-1 bg-white border border-slate-200 rounded-full text-[11px] text-slate-500 font-medium">
                    {isSystemAvatar ? 'System Avatar (Auto)' : 'Custom Developer Avatar'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: INTERESTS */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#2563EB] mb-2">
                    <Compass className="w-3.5 h-3.5" /> Specializations
                  </span>
                  <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                    What are your engineering interests?
                  </h2>
                  <p className="text-xs md:text-sm text-slate-500 mt-1">
                    Select the engineering domains and topics you love working on. This customizes your feed and project suggestions.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSkipStep(2)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition flex-shrink-0"
                >
                  <span>Skip</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 pt-2">
                {INTEREST_OPTIONS.map((item) => {
                  const isSelected = selectedInterests.includes(item.id);
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleInterest(item.id)}
                      className={`p-4 rounded-2xl text-left border transition-all ${
                        isSelected
                          ? 'bg-[#EFF6FF] border-[#2563EB] shadow-[0_2px_10px_rgba(37,99,235,0.08)]'
                          : 'bg-white border-[#EDF1F7] hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                            isSelected ? 'bg-[#2563EB] text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        {isSelected && <Check className="w-4 h-4 text-[#2563EB]" />}
                      </div>
                      <div className="text-xs font-bold text-slate-900 leading-tight">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                        {item.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
                <span>Selected: {selectedInterests.length} areas</span>
                <span className="text-slate-400">Optional — you can skip or update anytime</span>
              </div>
            </div>
          )}

          {/* STEP 3: PROGRAMMING LANGUAGES & TECH */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#2563EB] mb-2">
                    <Code2 className="w-3.5 h-3.5" /> Tech Stack
                  </span>
                  <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                    Select your programming languages & frameworks
                  </h2>
                  <p className="text-xs md:text-sm text-slate-500 mt-1">
                    Tag the languages you write in daily. You can click on presets or type your own custom tools.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSkipStep(3)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition flex-shrink-0"
                >
                  <span>Skip</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Add custom tag */}
              <form onSubmit={handleAddCustomLanguage} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add custom language or tool (e.g. Bun, Elixir, Kafka)..."
                  value={customLanguage}
                  onChange={(e) => setCustomLanguage(e.target.value)}
                  className="flex-1 bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] focus:bg-white focus:outline-none rounded-xl px-3.5 py-2 text-xs text-slate-900 transition"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>

              {/* Language Chips */}
              <div className="flex flex-wrap gap-2 pt-2">
                {PROGRAMMING_LANGUAGES.map((lang) => {
                  const isSelected = selectedLanguages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => toggleLanguage(lang)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                        isSelected
                          ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>

              {/* Selected custom badges */}
              {selectedLanguages.some((l) => !PROGRAMMING_LANGUAGES.includes(l)) && (
                <div className="pt-2">
                  <div className="text-[11px] font-bold uppercase text-slate-400 mb-2">
                    Custom Added:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedLanguages
                      .filter((l) => !PROGRAMMING_LANGUAGES.includes(l))
                      .map((l) => (
                        <span
                          key={l}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-[#2563EB] text-xs font-semibold border border-blue-200"
                        >
                          <span>{l}</span>
                          <button
                            type="button"
                            onClick={() => toggleLanguage(l)}
                            className="hover:text-rose-500"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                  </div>
                </div>
              )}

              <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
                <span>Selected: {selectedLanguages.length} technologies</span>
                <span className="text-slate-400">Optional — you can skip or update anytime</span>
              </div>
            </div>
          )}

          {/* STEP 4: PROFILE POLISH */}
          {step === 4 && (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#2563EB] mb-2">
                    <Sparkles className="w-3.5 h-3.5" /> Profile Polish
                  </span>
                  <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                    Tell the community a little about yourself
                  </h2>
                  <p className="text-xs md:text-sm text-slate-500 mt-1">
                    All these details are optional and can be updated anytime from your account settings.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSkipStep(4)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition flex-shrink-0"
                >
                  <span>Skip</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Headline
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Senior Software Engineer @ Acme | Building open systems"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    maxLength={120}
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-slate-900 transition"
                  />
                  <div className="text-[10px] text-slate-400 text-right mt-1">
                    {headline.length}/120
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Short Bio
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Briefly describe what you're working on or interested in..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    maxLength={300}
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] focus:bg-white focus:outline-none rounded-xl p-3 text-sm text-slate-900 transition resize-none"
                  />
                  <div className="text-[10px] text-slate-400 text-right mt-1">
                    {bio.length}/300
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Location
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="e.g. San Francisco, CA or Remote"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="w-full bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] focus:bg-white focus:outline-none rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Website / Portfolio / GitHub
                    </label>
                    <div className="relative">
                      <Globe className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="url"
                        placeholder="https://github.com/..."
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        className="w-full bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] focus:bg-white focus:outline-none rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 transition"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: WORKSPACE SETUP */}
          {step === 5 && (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#2563EB] mb-2">
                    <Rocket className="w-3.5 h-3.5" /> Workspace Launch
                  </span>
                  <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                    Ready to launch your workspace!
                  </h2>
                  <p className="text-xs md:text-sm text-slate-500 mt-1">
                    Your workspace is where your teams, projects, tasks, roadmaps, and video meetings come together.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSkipStep(5)}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition flex-shrink-0 disabled:opacity-60"
                >
                  <span>Skip & Launch</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Workspace Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Acme Engineering or Fareed's Workspace"
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-slate-900 transition"
                  />
                </div>

                <div
                  className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-2xl flex items-center justify-between cursor-pointer"
                  onClick={() => setCreateStarterProject(!createStarterProject)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center text-[#2563EB]">
                      <FolderKanban className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Create Starter Project
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Includes sample Kanban tasks, roadmap milestones, and team channels.
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={createStarterProject}
                    onChange={(e) => setCreateStarterProject(e.target.checked)}
                    className="w-4 h-4 text-[#2563EB] rounded focus:ring-blue-500"
                  />
                </div>

                {/* Summary Card */}
                <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-2xl text-xs space-y-1 text-emerald-900">
                  <div className="font-bold flex items-center gap-1.5 text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>You&apos;re all set!</span>
                  </div>
                  <p className="text-emerald-700 text-[11px]">
                    Handle: <span className="font-semibold">@{username || 'handle'}</span> • Specializations:{' '}
                    <span className="font-semibold">{selectedInterests.length}</span> • Stack:{' '}
                    <span className="font-semibold">{selectedLanguages.join(', ') || 'General'}</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="mt-8 pt-6 border-t border-[#EDF1F7] flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5">
              {step >= 2 && step <= 4 && (
                <button
                  type="button"
                  onClick={() => handleSkipStep(step)}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
                >
                  Skip this step
                </button>
              )}

              {step === 5 && (
                <button
                  type="button"
                  onClick={() => handleSkipStep(5)}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
                >
                  Skip & Launch with Defaults
                </button>
              )}

              {step < totalSteps ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_4px_12px_rgba(37,99,235,0.18)] transition"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleFinishOnboarding(false)}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-semibold shadow-[0_4px_16px_rgba(37,99,235,0.25)] transition"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Setting up workspace...</span>
                    </>
                  ) : (
                    <>
                      <Rocket className="w-4 h-4" />
                      <span>Finish & Launch Workspace</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
