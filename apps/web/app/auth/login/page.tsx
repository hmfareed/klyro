'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/lib/auth-context';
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

// ─── Left panel feature list ──────────────────────────────────────────────────
const FEATURES = [
  {
    icon: Zap,
    title: 'Work faster',
    desc: 'Build and deploy with powerful tools, in minutes.',
  },
  {
    icon: Users,
    title: 'Real-time collaboration',
    desc: 'Work together, share progress, and get things done.',
  },
  {
    icon: Shield,
    title: 'Enterprise-grade security',
    desc: 'Your code and data are always protected.',
  },
];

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

// ─── Left branding panel ──────────────────────────────────────────────────────
function LeftPanel() {
  return (
    <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] flex-col justify-between relative overflow-hidden bg-[#080E27] px-10 xl:px-14 py-10">
      {/* Glowing blob accents */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#2B5BE2] opacity-25 blur-[100px]" />
        <div className="absolute bottom-0 left-0 w-80 h-80 rounded-full bg-[#1E3A8A] opacity-30 blur-[120px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] rounded-full bg-[#1D4ED8] opacity-10 blur-[80px]" />
      </div>

      {/* Logo */}
      <div className="relative z-10">
        <Logo size="md" theme="dark" showTagline={false} />
      </div>

      {/* Hero copy */}
      <div className="relative z-10 flex-1 flex flex-col justify-center py-12">
        <h1 className="text-4xl xl:text-5xl font-extrabold text-white leading-tight tracking-tight">
          Welcome back,{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#38BDF8] to-[#3B82F6]">
            let&apos;s build.
          </span>
        </h1>
        <p className="mt-5 text-slate-300 text-base leading-relaxed max-w-sm">
          Log in to your Klyro account and continue working on your projects,
          collaborate with your team, and turn your ideas into real solutions.
        </p>

        {/* Feature cards */}
        <div className="mt-10 space-y-3">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="flex items-center gap-4 bg-white/5 border border-white/10 rounded-2xl px-4 py-3.5 backdrop-blur-sm"
            >
              <div className="shrink-0 w-9 h-9 rounded-xl bg-[#2B5BE2]/60 flex items-center justify-center">
                <Icon className="w-4.5 h-4.5 text-white" size={18} />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom tagline */}
      <div className="relative z-10 flex items-center gap-2 text-xs text-slate-500 tracking-widest uppercase">
        <span>IDEAS</span>
        <ArrowRight className="w-3 h-3" />
        <span>CODE</span>
        <ArrowRight className="w-3 h-3" />
        <span>IMPACT</span>
      </div>
    </div>
  );
}

// ─── Login form ───────────────────────────────────────────────────────────────
function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resetSuccess = searchParams.get('reset') === 'success';

  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in both email and password.');
      return;
    }

    setLoading(true);
    setError(null);

    const res = await login({ email, password });
    if (!res.success) {
      setError(res.error || 'Invalid credentials');
      setLoading(false);
      return;
    }

    router.push(res.redirectUrl || '/workspace');
  };

  return (
    <div className="min-h-screen flex font-sans">
      <LeftPanel />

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
                  className="w-full border border-slate-200 bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition"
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
                  className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] transition"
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
                  className="w-full border border-slate-200 bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10 focus:outline-none rounded-xl pl-10 pr-10 py-3 text-sm text-slate-900 placeholder-slate-400 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Keep signed in */}
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={keepSignedIn}
                onChange={(e) => setKeepSignedIn(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#2563EB] accent-[#2563EB] cursor-pointer"
              />
              <span className="text-sm text-slate-600">Keep me signed in</span>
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
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign in</span>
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
            className="mt-4 w-full h-12 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-xl flex items-center justify-center gap-3 transition"
          >
            <GoogleIcon />
            <span>Continue with Google</span>
          </button>

          {/* Footer link */}
          <p className="mt-6 text-center text-sm text-slate-500">
            Don&apos;t have an account?{' '}
            <Link
              href="/auth/register"
              className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition"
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
