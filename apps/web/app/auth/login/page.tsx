'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { sanitizeRedirectUrl } from '@klyro/types';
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
  CheckCircle2,
  AlertCircle,
  Zap,
  Users,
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
const LOGIN_HEADLINE = (
  <>
    Welcome back,
    <br />
    <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#38BDF8] to-[#3B82F6]">
      let&apos;s build.
    </span>
  </>
);

const LOGIN_SUBTEXT =
  'Log in to your Klyro account and continue working on your projects, collaborate with your team, and turn your ideas into real solutions.';

const LOGIN_FEATURES: AuthFeature[] = [
  { icon: Zap,    title: 'Work faster',               desc: 'Build and deploy with powerful tools, in minutes.' },
  { icon: Users,  title: 'Real-time collaboration',   desc: 'Work together, share progress, and get things done.' },
  { icon: Shield, title: 'Enterprise-grade security', desc: 'Your code and data are always protected.' },
];

// ─── Login form ───────────────────────────────────────────────────────────────
function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resetSuccess = searchParams.get('reset') === 'success';
  const paramError = searchParams.get('error');

  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(paramError || null);

  useEffect(() => {
    if (paramError) {
      setError(paramError);
    }
  }, [paramError]);

  // Persist the Get Started workspace-type choice (?mode=) so onboarding
  // skips its chooser even when the user signs in instead of registering.
  const modeParam = searchParams.get('mode');
  useEffect(() => {
    if (modeParam === 'team' || modeParam === 'personal') {
      try {
        window.localStorage.setItem('klyro:onboarding-mode', modeParam);
      } catch {
        /* storage unavailable */
      }
    }
  }, [modeParam]);

  const [requires2FA, setRequires2FA] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in both email and password.');
      return;
    }
    if (requires2FA && !twoFactorCode) {
      setError('Please enter your two-factor authentication code.');
      return;
    }
    setLoading(true);
    setError(null);

    const res = await login({ email, password, twoFactorCode: requires2FA ? twoFactorCode : undefined });
    if (!res.success) {
      if (res.requiresTwoFactor) {
        setRequires2FA(true);
        setLoading(false);
        setError(null);
        return;
      }
      setError(res.error || 'Invalid credentials');
      setLoading(false);
      return;
    }
    const redirectParam = searchParams.get('redirect');
    let safeTarget = sanitizeRedirectUrl(redirectParam, res.redirectUrl || '/workspace');
    if ((modeParam === 'team' || modeParam === 'personal') && safeTarget.startsWith('/onboarding')) {
      safeTarget += `${safeTarget.includes('?') ? '&' : '?'}mode=${modeParam}`;
    }
    router.push(safeTarget);
  };

  return (
    <div className="min-h-screen flex font-sans">
      <AuthLeftPanel
        headline={LOGIN_HEADLINE}
        subtext={LOGIN_SUBTEXT}
        features={LOGIN_FEATURES}
      />

      {/* Right — form panel */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 sm:px-10 py-12 bg-white">
        <div className="w-full max-w-[400px]">
          {/* Mobile logo */}
          <div className="lg:hidden mb-8 flex justify-center">
            <Link href="/" className="inline-block hover:opacity-90 transition">
              <Logo size="md" theme="light" showTagline={false} />
            </Link>
          </div>

          {/* Desktop logo */}
          <div className="hidden lg:flex justify-start mb-8">
            <Link href="/" className="inline-block hover:opacity-90 transition">
              <Logo size="md" theme="light" showTagline={false} />
            </Link>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Sign in to your account
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Welcome back! Please enter your details to continue.
          </p>

          {/* Alerts */}
          {resetSuccess && (
            <div className="mt-5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Password successfully reset! You can now sign in.</span>
            </div>
          )}
          {error && (
            <div className="mt-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            {/* Email */}
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-slate-200 bg-white focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-semibold text-slate-800">
                  Password
                </label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs font-medium text-primary hover:text-primary-hover transition"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Enter your password"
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
            </div>

            {/* Two-Factor Authentication Prompt (§69) */}
            {requires2FA ? (
              <div className="p-4 bg-blue-50/50 border border-blue-200 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-800">
                    Two-Factor Authentication Code
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setRequires2FA(false);
                      setTwoFactorCode('');
                    }}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    Back
                  </button>
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Enter 6-digit code or recovery code"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  className="w-full border border-slate-200 bg-white focus:border-primary focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 font-mono tracking-wider transition"
                />
                <p className="text-[11px] text-slate-500">
                  Enter the code generated by your authenticator app or one of your emergency recovery codes.
                </p>
              </div>
            ) : (
              /* Keep signed in */
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-primary accent-[#2563EB] cursor-pointer"
                />
                <span className="text-sm text-slate-600">Keep me signed in</span>
              </label>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 bg-primary hover:bg-primary-hover disabled:opacity-60 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(37,99,235,0.35)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.45)] transition-all duration-200 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{requires2FA ? 'Verifying...' : 'Signing in...'}</span>
                </>
              ) : (
                <>
                  <span>{requires2FA ? 'Verify & Sign in' : 'Sign in'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="mt-5 flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-xs text-slate-400">or</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          {/* Google SSO */}
          <button
            type="button"
            onClick={() => {
              window.location.href = '/api/auth/google';
            }}
            className="mt-4 w-full h-12 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-xl flex items-center justify-center gap-3 transition cursor-pointer"
          >
            <GoogleIcon />
            <span>Continue with Google</span>
          </button>

          {/* Footer link */}
          <p className="mt-6 text-center text-sm text-slate-500">
            Don&apos;t have an account?{' '}
            <Link
              href="/auth/register"
              className="font-semibold text-primary hover:text-primary-hover transition"
            >
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <LoginForm />
    </Suspense>
  );
}
