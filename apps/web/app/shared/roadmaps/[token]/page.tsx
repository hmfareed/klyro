import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getPublicRoadmapByToken } from '@klyro/core';
import { SharedRoadmapViewer } from '@/components/workspace/roadmap/SharedRoadmapViewer';
import { ShieldAlert, Compass } from 'lucide-react';

interface Props {
  params: Promise<{ token: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  try {
    const data = await getPublicRoadmapByToken(token);
    if (data?.roadmap?.name) {
      return {
        title: `${data.roadmap.name} - Roadmap | Klyro`,
        description: `View the public roadmap for ${data.roadmap.name} on Klyro.`,
      };
    }
  } catch {
    // fallback
  }
  return {
    title: 'Shared Roadmap - Klyro',
    description: 'Interactive product roadmap canvas on Klyro.',
  };
}

export default async function SharedRoadmapPage({ params }: Props) {
  const { token } = await params;
  let data: any = null;

  try {
    data = await getPublicRoadmapByToken(token);
  } catch {
    data = null;
  }

  if (!data || !data.roadmap) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 flex items-center justify-center text-amber-600 dark:text-amber-400 mb-6 shadow-sm">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
          Roadmap Not Available
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-8 leading-relaxed">
          This roadmap is either private, the public share link has been revoked by the workspace administrator, or the URL is incorrect.
        </p>
        <div className="flex gap-3">
          <Link
            href="/"
            className="px-5 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-xl text-sm font-semibold transition shadow-sm flex items-center gap-2"
          >
            <Compass className="w-4 h-4" />
            <span>Go to Klyro Home</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <SharedRoadmapViewer
      roadmap={data.roadmap}
      initialItems={data.items || []}
      initialConnections={data.connections || []}
    />
  );
}
