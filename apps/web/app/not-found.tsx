import Link from 'next/link';
import { ArrowLeft, Home } from 'lucide-react';
import { Logo } from '@/components/Logo';

/**
 * Renders inside the root layout, so it inherits the pre-paint theme script and
 * therefore must only use themed tokens - never hardcoded colors. Next's built-in
 * 404 hardcodes light-mode values, which is unreadable on the dark canvas.
 */
export default function NotFound() {
  return (
    <div className="min-h-screen bg-background text-ink-primary antialiased flex items-center justify-center px-6 py-16">
      <div className="w-full max-w-md text-center space-y-6">
        <Link
          href="/"
          aria-label="Klyro home"
          className="inline-flex items-center justify-center transition-opacity hover:opacity-80"
        >
          <Logo size="md" theme="auto" showTagline={false} />
        </Link>

        <div className="rounded-2xl border border-line-soft bg-surface p-8 space-y-5">
          <p className="text-5xl font-extrabold tracking-tight text-primary">404</p>

          <div className="space-y-1.5">
            <h1 className="text-lg font-bold tracking-tight text-slate-900">This page could not be found</h1>
            <p className="text-sm text-slate-500">
              The link may be broken or the page may have been moved.
            </p>
          </div>

          <div className="flex items-center justify-center gap-2.5 pt-1">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-btn text-xs font-semibold bg-primary hover:bg-primary-hover text-white shadow-sm transition"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Back to home</span>
            </Link>
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-btn text-xs font-semibold bg-surface border border-line text-slate-700 hover:bg-surface-hover transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Workspace</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
