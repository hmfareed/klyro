'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Logo } from '@/components/Logo';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Lock, AlertCircle, KeyRound, Shield } from 'lucide-react';

function ResetPasswordShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center px-4 py-12 font-sans">
      <div className="w-full max-w-[480px] rounded-2xl border border-slate-800/80 bg-[#0A0A0A] px-8 sm:px-12 py-10 shadow-[0_0_80px_rgba(37,99,235,0.08)]">
        <div className="flex justify-center">
          <Link href="/" className="inline-block hover:opacity-90 transition" aria-label="Klyro home">
            <Logo size="md" theme="dark" showTagline={false} />
          </Link>
        </div>
        <div className="mt-7 flex justify-center">
          <div className="w-14 h-14 rounded-full border border-[#1E3A5F] bg-[#0B1526] flex items-center justify-center">
            <KeyRound className="w-6 h-6 text-[#5BA4FF]" />
          </div>
        </div>
        {children}
        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-slate-500">
          <Shield className="w-3.5 h-3.5 text-[#0B66E4]" />
          <span className="border-l border-slate-800 pl-2">Your account security matters to us.</span>
        </div>
      </div>
    </div>
  );
}

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!token) {
    return (
      <ResetPasswordShell>
        <h1 className="mt-5 text-center text-2xl font-bold tracking-tight text-white">
          Link expired
        </h1>
        <p className="mt-2 text-center text-[13px] leading-relaxed text-slate-400">
          This password reset link is invalid or has expired. Request a fresh one to continue.
        </p>
        <Link
          href="/auth/forgot-password"
          className="mt-6 w-full h-12 bg-[#0B66E4] hover:bg-[#0958C7] text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 shadow-[0_4px_24px_rgba(11,102,228,0.4)] transition"
        >
          <span>Request new reset link</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
        <div className="mt-4 pt-3 text-center border-t border-slate-800/80">
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to sign in</span>
          </Link>
        </div>
      </ResetPasswordShell>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to reset password');
        setLoading(false);
        return;
      }

      router.push('/auth/login?reset=success');
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred');
      setLoading(false);
    }
  };

  return (
    <ResetPasswordShell>
      <h1 className="mt-5 text-center text-2xl font-bold tracking-tight text-white">
        Choose a new password
      </h1>
      <p className="mt-2 text-center text-[13px] leading-relaxed text-slate-400">
        Use at least 8 characters with a mix of letters and numbers.
      </p>

      {error && (
        <div className="mt-5 p-3.5 bg-rose-950/60 border border-rose-900/60 rounded-xl text-xs text-rose-300 space-y-2">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <p className="pl-[26px] text-rose-300/80">
            Links expire after 30 minutes and each new request replaces the previous one —{' '}
            <Link href="/auth/forgot-password" className="font-semibold text-rose-200 hover:underline">
              request a fresh link
            </Link>{' '}
            and use the latest email.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="new-password" className="block text-xs font-medium text-slate-300 mb-1.5">
            New password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              id="new-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#0B1526] border border-slate-800 focus:border-[#0B66E4] focus:outline-none rounded-xl pl-10 pr-10 py-3 text-sm text-white placeholder-slate-500 transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="confirm-password" className="block text-xs font-medium text-slate-300 mb-1.5">
            Confirm new password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              id="confirm-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              placeholder="Repeat your new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-[#0B1526] border border-slate-800 focus:border-[#0B66E4] focus:outline-none rounded-xl pl-10 pr-3.5 py-3 text-sm text-white placeholder-slate-500 transition"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 bg-[#0B66E4] hover:bg-[#0958C7] disabled:opacity-60 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 shadow-[0_4px_24px_rgba(11,102,228,0.4)] transition"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Saving new password...</span>
            </>
          ) : (
            <>
              <span>Save new password</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        <div className="pt-3 text-center border-t border-slate-800/80">
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to sign in</span>
          </Link>
        </div>
      </form>
    </ResetPasswordShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#050505]" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
