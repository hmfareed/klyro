'use client';

import React, { useState } from 'react';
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

// ─── Google SVG mark ─────────────────────────────────────────────────────────
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
        fill="#4285F4"
      />
      <path
        d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
        fill="#34A853"
      />
      <path
        d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332z"
        fill="#FBBC05"
      />
      <path
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.163 6.656 3.58 9 3.58z"
        fill="#EA4335"
      />
    </svg>
  );
}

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

    const res = await register({ name, email, password });
    if (!res.success) {
      setError(res.error || 'Failed to create account');
      setLoading(false);
      return;
    }
    router.push(res.redirectUrl || '/onboarding');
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
                  className="w-full border border-slate-200 bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition"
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
                  className="w-full border border-slate-200 bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition"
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
                  className="w-full border border-slate-200 bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-10 py-3 text-sm text-slate-900 placeholder-slate-400 transition"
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
                  className="w-full border border-slate-200 bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-10 py-3 text-sm text-slate-900 placeholder-slate-400 transition"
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
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#2563EB] accent-[#2563EB] cursor-pointer shrink-0"
              />
              <span className="text-sm text-slate-600 leading-relaxed">
                I agree to the{' '}
                <Link href="#" className="text-[#2563EB] hover:underline font-medium">Terms of Use</Link>{' '}
                and{' '}
                <Link href="#" className="text-[#2563EB] hover:underline font-medium">Privacy Policy</Link>.
              </span>
            </label>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(37,99,235,0.35)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.45)] transition-all duration-200"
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

          {/* Divider */}
          <div className="mt-5 flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-xs text-slate-400">or</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          {/* Google SSO */}
          <button
            type="button"
            className="mt-4 w-full h-12 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-xl flex items-center justify-center gap-3 transition"
          >
            <GoogleIcon />
            <span>Continue with Google</span>
          </button>

          {/* Footer link */}
          <p className="mt-6 text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link
              href="/auth/login"
              className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
