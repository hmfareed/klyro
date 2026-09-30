'use client';

import React, { useState } from 'react';
import {
  X, User, Link2, Wrench, Trophy, ShieldCheck, Settings as SettingsIcon,
  Bell, Palette, Lock, MonitorSmartphone, Pencil,
} from 'lucide-react';
import { EditProfileModal } from './EditProfileModal';
import { SocialLinksManager } from './SocialLinks';
import { SkillsManagerContent } from './Skills';
import { AchievementsCard } from './Achievements';
import { ActivityPrivacyCard } from './ProfileContent';
import { MessagePermissionCard } from './Messaging';
import { ConnectedAccountsCard } from './ConnectedAccountsCard';
import { ProfileVisibilityCard, ProfileSectionsCard, UsernameEditor } from './PrivacySettings';
import { NotificationSettingsCard } from './NotificationSettings';
import { AppearanceSettingsCard } from './AppearanceSettings';
import { SecuritySettingsCard } from './SecuritySettings';

const SECTIONS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'social', label: 'Social Links', icon: Link2 },
  { id: 'skills', label: 'Skills', icon: Wrench },
  { id: 'achievements', label: 'Achievements', icon: Trophy },
  { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
  { id: 'account', label: 'Account', icon: SettingsIcon },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: Lock },
  { id: 'sessions', label: 'Sessions', icon: MonitorSmartphone },
] as const;

/**
 * Profile settings shell (§41): one place for identity, links, skills,
 * achievements, privacy and account. Sessions land in a later step.
 */
export function ProfileSettingsModal({
  profile,
  initialSection = 'profile',
  onClose,
  onProfileChange,
}: {
  profile: any;
  initialSection?: string;
  onClose: () => void;
  onProfileChange?: (p: any) => void;
}) {
  const [section, setSection] = useState(initialSection);
  const [showEdit, setShowEdit] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[88vh] flex flex-col md:flex-row overflow-hidden">
        {/* Section nav */}
        <div className="md:w-52 flex-shrink-0 border-b md:border-b-0 md:border-r border-slate-100 p-3 overflow-x-auto md:overflow-y-auto">
          <div className="flex md:flex-col gap-1">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${section === s.id ? 'bg-blue-50 text-primary' : 'text-slate-500 hover:bg-slate-50'}`}
              >
                <s.icon className="w-3.5 h-3.5" />
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 min-w-0">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold">Profile Settings</h3>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>

          {section === 'profile' && (
            <div className="space-y-4">
              <div className="border border-slate-100 rounded-2xl p-4">
                <UsernameEditor current={profile.username} onChanged={(u) => onProfileChange?.({ ...profile, username: u })} />
              </div>
              <div className="border border-slate-100 rounded-2xl p-4 text-xs space-y-2">
                <div className="flex justify-between gap-3"><span className="text-slate-400">Display name</span><span className="font-semibold text-right">{profile.name}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-400">Username</span><span className="font-semibold text-right">@{profile.username}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-400">Headline</span><span className="font-semibold text-right truncate max-w-[220px]">{profile.headline || profile.jobTitle || '—'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-400">Location</span><span className="font-semibold text-right">{profile.location || '—'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-400">Bio</span><span className="font-semibold text-right truncate max-w-[220px]">{profile.bio || '—'}</span></div>
              </div>
              <button type="button" onClick={() => setShowEdit(true)} className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-bold transition">
                <Pencil className="w-3.5 h-3.5" /> Edit Profile
              </button>
              <p className="text-[11px] text-slate-400">Username changes arrive in a later step.</p>
            </div>
          )}

          {section === 'social' && (
            <div>
              <h4 className="text-xs font-bold mb-1">Social Links</h4>
              <p className="text-[11px] text-slate-400 mb-3">Display-only URLs shown on your profile — never OAuth access.</p>
              <SocialLinksManager />
            </div>
          )}

          {section === 'skills' && (
            <div>
              <h4 className="text-xs font-bold mb-1">Skills</h4>
              <p className="text-[11px] text-slate-400 mb-3">Self-declared proficiency — never inferred from task counts.</p>
              <SkillsManagerContent />
            </div>
          )}

          {section === 'achievements' && (
            <AchievementsCard username={profile.username} />
          )}

          {section === 'privacy' && (
            <div className="space-y-4">
              <ProfileVisibilityCard initial={profile.profileVisibility || 'workspace'} onChanged={(v) => onProfileChange?.({ ...profile, profileVisibility: v })} />
              <ProfileSectionsCard initial={profile.privacySections} onChanged={(s) => onProfileChange?.({ ...profile, privacySections: s })} />
              <ActivityPrivacyCard initial={profile.activityVisibility || 'workspace'} onChanged={(v) => onProfileChange?.({ ...profile, activityVisibility: v })} />
              <div className="bg-white border border-line-soft rounded-2xl p-5">
                <MessagePermissionCard initial={profile.messagePermission || 'workspace'} onChanged={(v) => onProfileChange?.({ ...profile, messagePermission: v })} />
              </div>
            </div>
          )}

          {section === 'account' && (
            <div className="space-y-4">
              <div className="border border-slate-100 rounded-2xl p-4 text-xs space-y-2">
                <div className="flex justify-between gap-3"><span className="text-slate-400">Email</span><span className="font-semibold text-right truncate">{profile.email || '—'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-400">Timezone</span><span className="font-semibold text-right">{profile.timezone || '—'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-400">Member since</span><span className="font-semibold text-right">{profile.memberSince ? new Date(profile.memberSince).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '—'}</span></div>
              </div>
              <ConnectedAccountsCard />
            </div>
          )}

          {section === 'notifications' && (
            <div>
              <h4 className="text-xs font-bold mb-3">Notifications</h4>
              <NotificationSettingsCard />
            </div>
          )}

          {section === 'security' && <SecuritySettingsCard />}

          {section === 'appearance' && <AppearanceSettingsCard />}

          {section === 'sessions' && (
            <div className="text-center py-10">
              <p className="text-xs font-bold capitalize">{section}</p>
              <p className="text-[11px] text-slate-400 mt-1">Arrives in a later settings step.</p>
            </div>
          )}
        </div>
      </div>

      {showEdit && (
        <EditProfileModal
          profile={profile}
          onClose={() => setShowEdit(false)}
          onSaved={(p) => {
            onProfileChange?.(p);
            setShowEdit(false);
          }}
        />
      )}
    </div>
  );
}
