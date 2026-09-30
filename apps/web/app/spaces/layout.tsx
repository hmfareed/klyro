'use client';

import type React from 'react';
import { ShellRouteLayout } from '@/components/spaces/shell/ShellRouteLayout';

/** Revamp §2 — the shell wraps every route group that uses it. */
export default function SpacesLayout({ children }: { children: React.ReactNode }) {
  return <ShellRouteLayout>{children}</ShellRouteLayout>;
}
