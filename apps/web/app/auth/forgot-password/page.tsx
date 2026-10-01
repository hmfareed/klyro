'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Mail, AlertCircle, KeyRound, Shield } from 'lucide-react';

/**
 * Password reset request — dark centered card per
 * `User Interface/Paasword Reset Screen/password reset screen.jpg`:
 * logo, key medallion, heading, email capture, blue CTA, back link,
 * shield footer.
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [testResetLink, setTestResetLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError('Please provide your account email address.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to submit request');
        setLoading(false);
        return;
      }

      setSubmitted(true);
      if (data.testResetLink) {
        setTestResetLink(data.testResetLink);
      }
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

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

        <h1 className="mt-5 text-center text-2xl font-bold tracking-tight text-white">
          Reset your password
        </h1>
        <p className="mt-2 text-center text-[13px] leading-relaxed text-slate-400">
          Enter the email associated with your Klyro account and we&apos;ll send you a secure reset link.
        </p>

        {error && (
          <div className="mt-5 p-3.5 bg-rose-950/60 border border-rose-900/60 rounded-xl flex items-center gap-2.5 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {submitted ? (
          <div className="mt-6 space-y-4">
            <div className="p-4 bg-emerald-950/50 border border-emerald-900/60 rounded-2xl flex items-start gap-3 text-xs text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-emerald-100 mb-1">Check your inbox</div>
                <p className="text-emerald-300/90 leading-relaxed">
                  If an account with <span className="font-semibold text-emerald-100">{email}</span> exists, we sent a single-use secure reset link. It expires in 30 minutes.
                </p>
              </div>
            </div>

            {testResetLink && (
              <div className="p-4 bg-[#0B1526] border border-[#1E3A5F] rounded-2xl space-y-2 text-xs">
                <div className="font-semibold text-[#5BA4FF]">Development quick link</div>
                <p className="text-slate-400 text-[11px]">
                  In development you can open the reset link directly, no inbox needed:
                </p>
                <Link
                  href={testResetLink}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#5BA4FF] hover:underline break-all"
                >
                  <span>Open reset password form</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              </div>
            )}

            <div className="pt-3 text-center border-t border-slate-800/80">
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to sign in</span>
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  id="reset-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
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
                  <span>Sending reset link...</span>
                </>
              ) : (
                <>
                  <span>Send reset link</span>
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
        )}

        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-slate-500">
          <Shield className="w-3.5 h-3.5 text-[#0B66E4]" />
          <span className="border-l border-slate-800 pl-2">Your account security matters to us.</span>
        </div>
      </div>
    </div>
  );
}
