'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { AuthLeftPanel } from '@/components/auth/AuthLeftPanel';
import type { AuthFeature } from '@/components/auth/AuthLeftPanel';
import { Logo } from '@/components/Logo';
import {
  ArrowRight,
  Loader2,
  Mail,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Sparkles,
  Inbox,
} from 'lucide-react';

// ─── Left panel config ────────────────────────────────────────────────────────
const VERIFY_HEADLINE = (
  <>
    Verify your
    <br />
    <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#38BDF8] to-[#3B82F6]">
      account.
    </span>
  </>
);

const VERIFY_SUBTEXT =
  'We sent a 6-digit confirmation code to your email. Enter it below to activate your account and start collaborating on Klyro.';

const VERIFY_FEATURES: AuthFeature[] = [
  {
    icon: ShieldCheck,
    title: 'Account Protection',
    desc: 'Email verification ensures only you can access and manage your workspace.',
  },
  {
    icon: Inbox,
    title: 'Check Your Inbox',
    desc: 'The code is valid for 10 minutes. Be sure to check your spam folder if it doesn’t arrive.',
  },
  {
    icon: Sparkles,
    title: 'Instant Activation',
    desc: 'Once confirmed, your account will be immediately ready for onboarding and project creation.',
  },
];

// ─── Form Component ───────────────────────────────────────────────────────────
function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refreshUser } = useAuth();

  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(60);
  const [devOtp, setDevOtp] = useState<string | null>(null);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Initialize email from query param or session user
  useEffect(() => {
    const qEmail = searchParams.get('email');
    if (qEmail) {
      setEmail(qEmail);
    } else if (user?.email) {
      setEmail(user.email);
    }
  }, [searchParams, user]);

  // Carry the Get Started workspace-type choice (?mode=) through verification
  // so onboarding skips its chooser. localStorage is the primary channel;
  // the query param covers fresh browsers where it is missing.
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

  const withMode = (url: string) => {
    const m = modeParam === 'team' || modeParam === 'personal' ? modeParam : null;
    if (!m || !url.startsWith('/onboarding')) return url;
    return `${url}${url.includes('?') ? '&' : '?'}mode=${m}`;
  };

  // Check if current user is already verified
  useEffect(() => {
    async function checkStatus() {
      try {
        const query = email ? `?email=${encodeURIComponent(email)}` : '';
        const res = await fetch(`/api/auth/verify-email${query}`);
        if (res.ok) {
          const data = await res.json();
          if (data.isVerified) {
            router.push(data.onboardingCompleted ? '/workspace' : withMode('/onboarding'));
          } else {
            if (data.email && !email) {
              setEmail(data.email);
            }
            if (data.devOtp) {
              setDevOtp(data.devOtp);
            }
          }
        }
      } catch {
        // ignore
      }
    }
    checkStatus();
  }, [router, email]);

  // Focus the first input box on mount
  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  // Cooldown countdown timer for resend
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Handle single digit input
  const handleDigitChange = (index: number, val: string) => {
    const cleaned = val.replace(/\D/g, '');

    // Handle single digit
    if (cleaned.length <= 1) {
      const next = [...digits];
      next[index] = cleaned;
      setDigits(next);
      setError(null);

      // Auto-advance
      if (cleaned && index < 5) {
        inputRefs.current[index + 1]?.focus();
      }

      // If last digit filled, auto submit
      if (cleaned && index === 5 && next.every((d) => d !== '')) {
        void submitCode(next.join(''));
      }
    }
  };

  // Handle paste full 6-digit code
  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;

    const next = [...digits];
    for (let i = 0; i < 6; i++) {
      next[i] = pasted[i] || '';
    }
    setDigits(next);
    setError(null);

    // Focus last filled or next empty
    const focusIndex = Math.min(pasted.length, 5);
    inputRefs.current[focusIndex]?.focus();

    if (pasted.length === 6) {
      void submitCode(pasted);
    }
  };

  // Handle Backspace navigation
  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      } else if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        setDigits(next);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  // Submit code to API
  const submitCode = async (codeString?: string) => {
    const code = codeString || digits.join('');
    if (code.length !== 6) {
      setError('Please enter all 6 digits of your verification code.');
      return;
    }

    setLoading(true);
    setError(null);
    setResendSuccess(null);

    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, email: email || undefined }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Verification failed. Please check the code and try again.');
        setLoading(false);
        return;
      }

      await refreshUser();
      router.push(withMode(data.redirectUrl || '/onboarding'));
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred. Please try again.');
      setLoading(false);
    }
  };

  // Resend OTP handler
  const handleResend = async () => {
    if (cooldown > 0 || resending) return;

    setResending(true);
    setError(null);
    setResendSuccess(null);

    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resend: true, email: email || undefined }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to resend verification code. Please wait a moment.');
        setResending(false);
        return;
      }

      if (data.devOtp) {
        setDevOtp(data.devOtp);
      }
      setResendSuccess('A new 6-digit verification code has been sent to your email.');
      setCooldown(60);
      setDigits(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } catch (err: any) {
      setError(err.message || 'Failed to resend verification code.');
    } finally {
      setResending(false);
    }
  };

  const handleAutoFill = (code: string) => {
    const chars = code.split('').slice(0, 6);
    const next = [...digits];
    for (let i = 0; i < 6; i++) {
      next[i] = chars[i] || '';
    }
    setDigits(next);
    setError(null);
    inputRefs.current[5]?.focus();
    void submitCode(code);
  };

  return (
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

      {/* Icon badge */}
      <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-50 text-primary flex items-center justify-center mb-5 shadow-sm border border-blue-100">
        <Mail className="w-7 h-7" />
      </div>

      <h2 className="text-2xl font-bold tracking-tight text-slate-900 text-center">
        Check your email
      </h2>
      <p className="mt-2 text-sm text-slate-500 text-center leading-relaxed">
        We sent a 6-digit confirmation code to{' '}
        {email ? (
          <span className="font-semibold text-slate-800 break-all">{email}</span>
        ) : (
          <span className="font-semibold text-slate-800">your email address</span>
        )}
      </p>

      {/* Development OTP Banner */}
      {devOtp && (
        <div className="mt-5 p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs text-amber-900 animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Development code: <strong className="font-mono text-sm tracking-wider font-bold text-amber-950">{devOtp}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleAutoFill(devOtp)}
            className="text-xs font-semibold text-amber-700 hover:text-amber-900 underline ml-2 cursor-pointer"
          >
            Auto-fill
          </button>
        </div>
      )}

      {/* Error alert */}
      {error && (
        <div className="mt-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-700 animate-in fade-in duration-200">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Success alert */}
      {resendSuccess && (
        <div className="mt-5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-xs text-emerald-800 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{resendSuccess}</span>
        </div>
      )}

      {/* Code Input Boxes */}
      <div className="mt-8">
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 text-center mb-3">
          Enter 6-Digit Code
        </label>
        <div className="flex justify-between gap-2 sm:gap-2.5">
          {digits.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={1}
              value={digit}
              onChange={(e) => handleDigitChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={handlePaste}
              disabled={loading}
              className={`w-12 h-14 sm:w-14 sm:h-16 text-center text-xl sm:text-2xl font-bold rounded-xl border bg-white transition duration-150 focus:outline-none focus:ring-2 ${
                digit
                  ? 'border-primary text-primary bg-blue-50/20'
                  : 'border-slate-200 text-slate-900 focus:border-primary focus:ring-[#2563EB]/15'
              } disabled:opacity-50`}
            />
          ))}
        </div>
      </div>

      {/* Submit Button */}
      <button
        type="button"
        onClick={() => submitCode()}
        disabled={loading || digits.some((d) => !d)}
        className="mt-6 w-full h-12 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-semibold rounded-full flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(37,99,235,0.35)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.45)] transition-all duration-200"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Verifying code...</span>
          </>
        ) : (
          <>
            <span>Verify & Continue</span>
            <ArrowRight className="w-4 h-4" />
          </>
        )}
      </button>

      {/* Resend Code Section */}
      <div className="mt-8 text-center border-t border-slate-100 pt-6">
        <p className="text-xs text-slate-500 mb-2">
          Didn&apos;t receive the email? Check your spam folder or
        </p>
        {cooldown > 0 ? (
          <p className="text-xs font-medium text-slate-400">
            Resend code in <span className="text-slate-600 font-semibold">{cooldown}s</span>
          </p>
        ) : (
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-hover hover:underline transition disabled:opacity-50"
          >
            {resending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Sending new code...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Resend verification code</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <p className="mt-6 text-center text-xs text-slate-400">
        Wrong email?{' '}
        <Link
          href="/auth/register"
          className="font-semibold text-primary hover:underline"
        >
          Sign up with another email
        </Link>{' '}
        or{' '}
        <Link
          href="/auth/login"
          className="font-semibold text-primary hover:underline"
        >
          sign in
        </Link>
      </p>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen flex font-sans">
      <AuthLeftPanel
        headline={VERIFY_HEADLINE}
        subtext={VERIFY_SUBTEXT}
        features={VERIFY_FEATURES}
      />

      {/* Right panel */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 sm:px-10 py-12 bg-white overflow-y-auto">
        <Suspense
          fallback={
            <div className="w-full max-w-[420px] p-8 space-y-4">
              <div className="w-12 h-12 bg-slate-100 rounded-2xl mx-auto animate-pulse" />
              <div className="h-6 bg-slate-100 rounded-lg w-48 mx-auto animate-pulse" />
              <div className="h-4 bg-slate-100 rounded-lg w-64 mx-auto animate-pulse" />
            </div>
          }
        >
          <VerifyEmailForm />
        </Suspense>
      </div>
    </div>
  );
}
