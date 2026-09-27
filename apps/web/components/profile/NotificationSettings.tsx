'use client';

import React, { useEffect, useState } from 'react';

const EVENT_META = [
  { id: 'teamInvitations', label: 'Team invitations' },
  { id: 'followRequests', label: 'Follow requests' },
  { id: 'newFollowers', label: 'New followers' },
  { id: 'messageRequests', label: 'Message requests' },
  { id: 'messages', label: 'Messages' },
  { id: 'achievementUnlocked', label: 'Achievement unlocked' },
  { id: 'projectActivity', label: 'Project activity' },
  { id: 'roadmapActivity', label: 'Roadmap activity' },
  { id: 'mentions', label: 'Mentions' },
] as const;

const CHANNEL_META = [
  { id: 'inApp', label: 'In-app', hint: 'Inside Klyro.' },
  { id: 'email', label: 'Email', hint: 'Arrives with email delivery.' },
  { id: 'push', label: 'Push', hint: 'Arrives with push delivery.' },
] as const;

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      role="switch"
      aria-checked={on}
      className={`relative w-8 h-[18px] rounded-full transition flex-shrink-0 ${on ? 'bg-[#2563EB]' : 'bg-slate-200'}`}
    >
      <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-all ${on ? 'left-[16px]' : 'left-[2px]'}`} />
    </button>
  );
}

/** Notification preferences (§47). Delivery honors these as it lands. */
export function NotificationSettingsCard() {
  const [events, setEvents] = useState<Record<string, boolean>>({});
  const [channels, setChannels] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/v1/users/me/notification-settings');
        const json = await res.json();
        if (res.ok) {
          setEvents(json.data.events || {});
          setChannels(json.data.channels || {});
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function patch(body: Record<string, any>, rollback: () => void) {
    try {
      const res = await fetch('/api/v1/users/me/notification-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('failed');
    } catch {
      rollback();
    }
  }

  function toggleEvent(id: string) {
    const prev = events[id] !== false;
    setEvents((e) => ({ ...e, [id]: !prev }));
    patch({ events: { [id]: !prev } }, () => setEvents((e) => ({ ...e, [id]: prev })));
  }

  function toggleChannel(id: string) {
    const prev = channels[id] === true;
    setChannels((c) => ({ ...c, [id]: !prev }));
    patch({ channels: { [id]: !prev } }, () => setChannels((c) => ({ ...c, [id]: prev })));
  }

  if (loading) return <p className="text-[11px] text-slate-400">Loading notification settings…</p>;

  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-xs font-bold mb-1">Notify me about</h4>
        <div className="space-y-1">
          {EVENT_META.map((m) => (
            <div key={m.id} className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-slate-50">
              <span className="text-xs font-semibold">{m.label}</span>
              <Toggle on={events[m.id] !== false} onClick={() => toggleEvent(m.id)} />
            </div>
          ))}
        </div>
      </div>
      <div>
        <h4 className="text-xs font-bold mb-1">Channels</h4>
        <div className="space-y-1">
          {CHANNEL_META.map((m) => (
            <div key={m.id} className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-slate-50">
              <span>
                <span className="block text-xs font-semibold">{m.label}</span>
                <span className="block text-[11px] text-slate-400">{m.hint}</span>
              </span>
              <Toggle on={m.id === 'inApp' ? channels[m.id] !== false : channels[m.id] === true} onClick={() => toggleChannel(m.id)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
