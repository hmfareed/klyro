'use client';

import type React from 'react';
import { ShellRouteLayout } from '@/components/spaces/shell/ShellRouteLayout';

export default function ProjectsLayout({ children }: { children: React.ReactNode }) {
  return <ShellRouteLayout>{children}</ShellRouteLayout>;
}
