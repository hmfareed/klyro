'use client';

import React from 'react';

function getInitials(name?: string): string {
  if (!name) return 'U';
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const SIZE_MAP: Record<string, string> = {
  xs: 'w-6 h-6 text-[9px]',
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-10 h-10 text-xs',
  lg: 'w-20 h-20 text-xl',
  xl: 'w-28 h-28 text-2xl',
};

const DOT_MAP: Record<string, string> = {
  xs: 'w-1.5 h-1.5 border',
  sm: 'w-2 h-2 border',
  md: 'w-2.5 h-2.5 border-2',
  lg: 'w-4 h-4 border-2',
  xl: 'w-5 h-5 border-4',
};

export function KlyroAvatar({
  user,
  size = 'md',
  showStatus = false,
  className = '',
}: {
  user?: { name?: string; avatarUrl?: string; onlineStatus?: string } | null;
  size?: keyof typeof SIZE_MAP;
  showStatus?: boolean;
  className?: string;
}) {
  const status = user?.onlineStatus || 'offline';
  const dotColor =
    status === 'online' ? 'bg-emerald-500' : status === 'away' ? 'bg-amber-400' : 'bg-slate-300';
  const sizeCls = SIZE_MAP[size] || SIZE_MAP.md;

  return (
    <span className={`relative inline-flex flex-shrink-0 ${className}`}>
      {user?.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={user.avatarUrl}
          alt={user?.name || 'User'}
          className={`${sizeCls} rounded-full object-cover border border-white shadow-sm bg-slate-100`}
        />
      ) : (
        <span
          className={`${sizeCls} rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center font-bold text-white border border-white shadow-sm`}
          aria-label={user?.name || 'User'}
        >
          {getInitials(user?.name)}
        </span>
      )}
      {showStatus && (
        <span
          title={status}
          className={`absolute bottom-0 right-0 rounded-full border-white ${DOT_MAP[size] || DOT_MAP.md} ${dotColor}`}
        />
      )}
    </span>
  );
}
