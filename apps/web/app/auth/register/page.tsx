'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { AuthLeftPanel } from '@/components/auth/AuthLeftPanel';
import type { AuthFeature } from '@/components/auth/AuthLeftPanel';
import { Logo } from '@/components/Logo';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
  AlertCircle,
  Zap,
  Code2,
  Shield,
} from 'lucide-react';

// ─── Left panel config ────────────────────────────────────────────────────────
const REGISTER_HEADLINE = (
  <>
    Build faster,
    <br />
    <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#38BDF8] to-[#3B82F6]">
      together.
    </span>
  </>
);

const REGISTER_SUBTEXT =
  'Klyro is your workspace for building, collaborating and shipping great projects — all in one place.';

const REGISTER_FEATURES: AuthFeature[] = [
  { icon: Zap,    title: 'Collaborate in real-time',  desc: 'Work together with your team, anywhere, anytime.' },
  { icon: Code2,  title: 'Build with the best tools', desc: 'Integrated development, deployment and more.' },
  { icon: Shield, title: 'Secure by design',          desc: 'Your code and data are always protected.' },
];

// ─── Register form ────────────────────────────────────────────────────────────
export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();

  const [mode, setMode] = useState<'personal' | 'team' | null>(null);

  // Persist the workspace-type choice from Get Started (?mode=) so onboarding
  // can skip its chooser and jump straight into the right flow.
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('mode');
      if (q === 'team' || q === 'personal') {
        setMode(q);
        window.localStorage.setItem('klyro:onboarding-mode', q);
      } else {
        const saved = window.localStorage.getItem('klyro:onboarding-mode');
        if (saved === 'team' || saved === 'personal') setMode(saved);
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Password strength
  const hasMinLen = password.length >= 8;
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const strengthScore = [hasMinLen, hasNumber, hasSpecial].filter(Boolean).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) { setError('Please enter your full name.'); return; }
    if (!email.trim()) { setError('Please enter your email address.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters long.'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
    if (!agreedToTerms) { setError('Please agree to the Terms of Use and Privacy Policy.'); return; }

    setLoading(true);
    setError(null);

    const res = await register({ name, email, password, accountType: mode === 'personal' ? 'personal' : 'team' });
    if (!res.success) {
      setError(res.error || 'Failed to create account');
      setLoading(false);
      return;
    }
    let next = res.redirectUrl || '/onboarding';
    if (mode) {
      const sep = next.includes('?') ? '&' : '?';
      next = `${next}${sep}mode=${mode}`;
    }
    router.push(next);
  };

  return (
    <div className="min-h-screen flex font-sans">
      <AuthLeftPanel
        headline={REGISTER_HEADLINE}
        subtext={REGISTER_SUBTEXT}
        features={REGISTER_FEATURES}
      />

      {/* Right — form panel */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 sm:px-10 py-12 bg-white overflow-y-auto">
        <div className="w-full max-w-[420px]">
          {/* Mobile logo */}
          <div className="lg:hidden mb-8 flex justify-center">
            <Link href="/" className="inline-block hover:opacity-90 transition">
              <Logo size="md" theme="light" showTagline={false} />
            </Link>
          </div>

          {/* Desktop logo */}
          <div className="hidden lg:flex justify-center mb-6">
            <Link href="/" className="inline-block hover:opacity-90 transition">
              <Logo size="md" theme="light" showTagline={false} />
            </Link>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900 text-center">
            Create your Klyro account
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 text-center">
            Get started in seconds and configure your workspace
          </p>

          {/* Error alert */}
          {error && (
            <div className="mt-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {/* Full name */}
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder="Mohammed Fareed"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border border-slate-200 bg-white focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition"
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-semibold text-slate-800">
                  Email Address
                </label>
                <span className="text-xs text-slate-400">Personal or work email</span>
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com (personal or work)"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-slate-200 bg-white focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition"
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                Personal email preferred, work email is also welcome.
              </p>
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-slate-200 bg-white focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-10 py-3 text-sm text-slate-900 placeholder-slate-400 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Strength indicator */}
              {password.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex gap-1.5 h-1">
                    <div className={`flex-1 rounded-full transition-all ${strengthScore >= 1 ? 'bg-amber-400' : 'bg-slate-200'}`} />
                    <div className={`flex-1 rounded-full transition-all ${strengthScore >= 2 ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                    <div className={`flex-1 rounded-full transition-all ${strengthScore >= 3 ? 'bg-emerald-600' : 'bg-slate-200'}`} />
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <span className={hasMinLen ? 'text-emerald-600 font-medium' : ''}>✓ 8+ chars</span>
                    <span className={hasNumber ? 'text-emerald-600 font-medium' : ''}>✓ 1 number</span>
                    <span className={hasSpecial ? 'text-emerald-600 font-medium' : ''}>✓ 1 symbol</span>
                  </div>
                </div>
              )}
            </div>

            {/* Confirm password */}
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  placeholder="Repeat your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full border border-slate-200 bg-white focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-10 py-3 text-sm text-slate-900 placeholder-slate-400 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Terms checkbox */}
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-primary accent-[#2563EB] cursor-pointer shrink-0"
              />
              <span className="text-sm text-slate-600 leading-relaxed">
                I agree to the{' '}
                <Link href="#" className="text-primary hover:underline font-medium">Terms of Use</Link>{' '}
                and{' '}
                <Link href="#" className="text-primary hover:underline font-medium">Privacy Policy</Link>.
              </span>
            </label>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 bg-primary hover:bg-primary-hover disabled:opacity-60 text-white text-sm font-semibold rounded-full flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(37,99,235,0.35)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.45)] transition-all duration-200"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating account...</span>
                </>
              ) : (
                <>
                  <span>Continue to Onboarding</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Legal note */}
          <p className="mt-4 text-xs text-slate-400 text-center leading-relaxed">
            By creating an account you agree to Klyro&apos;s{' '}
            <Link href="#" className="underline hover:text-slate-600">Terms of Service</Link>{' '}
            and{' '}
            <Link href="#" className="underline hover:text-slate-600">Privacy Policy</Link>.
          </p>

          {/* Footer link */}
          <p className="mt-6 text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link
              href={mode ? `/auth/login?mode=${mode}` : '/auth/login'}
              className="font-semibold text-primary hover:text-primary-hover transition"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
