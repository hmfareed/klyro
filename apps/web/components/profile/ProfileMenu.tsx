'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal, Share2, Link2, Ban, Flag, Check } from 'lucide-react';

export function ProfileMenu({ username, displayName }: { username: string; displayName: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  function profileUrl() {
    return `${window.location.origin}/u/${username}`;
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(profileUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable — still close the menu
    }
    setOpen(false);
  }

  async function share() {
    const url = profileUrl();
    try {
      if (navigator.share) {
        await navigator.share({ title: `${displayName} on Klyro`, url });
        setOpen(false);
        return;
      }
    } catch {
      // user dismissed — fall through
    }
    copyLink();
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="p-2 border border-slate-200 rounded-xl text-slate-400 hover:text-slate-600 transition"
        aria-label="Profile options"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
      {open && (
        <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-2xl shadow-xl p-1.5 z-40 text-xs font-medium">
          <button type="button" onClick={share} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-left">
            <Share2 className="w-3.5 h-3.5 text-slate-400" /> Share Profile
          </button>
          <button type="button" onClick={copyLink} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-left">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Link2 className="w-3.5 h-3.5 text-slate-400" />}
            {copied ? 'Copied!' : 'Copy Profile Link'}
          </button>
          <div className="border-t border-slate-100 my-1" />
          <span title="Blocking arrives in a later step" className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-slate-300 cursor-not-allowed">
            <Ban className="w-3.5 h-3.5" /> Block User
          </span>
          <span title="Reporting arrives in a later step" className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-slate-300 cursor-not-allowed">
            <Flag className="w-3.5 h-3.5" /> Report User
          </span>
        </div>
      )}
    </div>
  );
}
