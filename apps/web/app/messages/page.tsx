import { Suspense } from 'react';
import { MessagesClient } from '@/components/messages/MessagesClient';

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center text-xs text-slate-500">Loading chat…</div>}>
      <MessagesClient />
    </Suspense>
  );
}
