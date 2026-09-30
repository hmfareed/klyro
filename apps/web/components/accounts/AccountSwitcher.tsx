'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronDown,
  Check,
  Plus,
  UserPlus,
  X,
  Loader2,
  Lock,
  Mail,
  AlertCircle,
  LogOut,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

export interface SavedAccount {
  id: string;
  name: string;
  username: string;
  email: string;
  avatarUrl?: string;
  token?: string;
}

const STORAGE_KEY = 'klyro:savedAccounts';

function getInitials(name?: string) {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AccountSwitcher() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>([]);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Sync current user into savedAccounts
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      let list: SavedAccount[] = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) list = [];

      if (user?.id) {
        const currentId = user.id;
        const existingIdx = list.findIndex((a) => a.id === currentId);
        const currentData: SavedAccount = {
          id: currentId,
          name: user.name || 'User',
          username: user.username || 'user',
          email: user.email || '',
          avatarUrl: user.avatarUrl || '',
        };

        if (existingIdx >= 0) {
          list[existingIdx] = { ...list[existingIdx], ...currentData };
        } else {
          list.push(currentData);
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      }
      setSavedAccounts(list);
    } catch {
      // localStorage failure fallback
    }
  }, [user]);

  // Click outside to close dropdown
  useEffect(() => {
    function handleDocClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  const handleSwitch = async (account: SavedAccount) => {
    if (account.id === user?.id) {
      setOpen(false);
      return;
    }

    setSwitchingId(account.id);
    try {
      const res = await fetch('/api/auth/switch-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'switch',
          userId: account.id,
          token: account.token,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to switch account');
      }

      // Update stored accounts with any refreshed token
      if (data.token) {
        const raw = localStorage.getItem(STORAGE_KEY);
        let list: SavedAccount[] = raw ? JSON.parse(raw) : [];
        const idx = list.findIndex((a) => a.id === account.id);
        if (idx >= 0) {
          list[idx].token = data.token;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        }
      }

      setOpen(false);
      // Reload workspace with new account context
      window.location.reload();
    } catch (err: any) {
      alert(err.message || 'Failed to switch account');
      setSwitchingId(null);
    }
  };

  const handleRemoveAccount = (e: React.MouseEvent, accountId: string) => {
    e.stopPropagation();
    try {
      const filtered = savedAccounts.filter((a) => a.id !== accountId);
      setSavedAccounts(filtered);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    } catch {
      // ignore
    }
  };

  const userDisplayName = user?.name || 'User';
  const userInitials = getInitials(user?.name);
  const userHandle = user?.username ? `@${user.username}` : user?.email || '';

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-[#EDF1F7] bg-[#F8FAFC] text-xs font-semibold text-slate-700 hover:border-slate-300 transition"
        aria-label="Switch account"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2 truncate">
          {user?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatarUrl} alt="" className="w-5 h-5 rounded-full object-cover" />
          ) : (
            <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center text-[9px] font-bold">
              {userInitials}
            </span>
          )}
          <span className="truncate">{userDisplayName}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 flex-shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Switch Account Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 mt-1 bg-white border border-[#EDF1F7] rounded-xl shadow-xl z-40 py-1 text-xs">
          <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Switch account
            </span>
            <span className="text-[10px] text-slate-400 truncate max-w-[120px]">
              {userHandle}
            </span>
          </div>

          {/* Accounts list */}
          <div className="py-1 max-h-60 overflow-y-auto">
            {savedAccounts.map((acc) => {
              const isActive = acc.id === user?.id;
              const isSwitching = switchingId === acc.id;

              return (
                <div
                  key={acc.id}
                  onClick={() => !isActive && !isSwitching && handleSwitch(acc)}
                  className={`group flex items-center justify-between px-3 py-2 transition ${
                    isActive
                      ? 'bg-blue-50/60 text-slate-900 cursor-default'
                      : 'hover:bg-slate-50 text-slate-700 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {acc.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={acc.avatarUrl}
                        alt=""
                        className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-[#2563EB] text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                        {getInitials(acc.name)}
                      </span>
                    )}
                    <div className="min-w-0 text-left">
                      <div className="font-semibold text-slate-800 truncate leading-tight">
                        {acc.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate leading-tight">
                        @{acc.username || acc.email}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                    {isSwitching ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#2563EB] animate-spin" />
                    ) : isActive ? (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-blue-100/70 text-[#2563EB] text-[10px] font-bold"
                        title="Active account"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                        Active
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => handleRemoveAccount(e, acc.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Remove from switch list"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-100 my-1" />

          {/* Add account button */}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setShowAddModal(true);
            }}
            className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 hover:bg-slate-50 font-medium transition"
          >
            <Plus className="w-3.5 h-3.5 text-slate-400" />
            <span>Add account</span>
          </button>
        </div>
      )}

      {/* Add Account Modal */}
      {showAddModal && (
        <AddAccountModal
          onClose={() => setShowAddModal(false)}
          onAccountAdded={(newAccount) => {
            const raw = localStorage.getItem(STORAGE_KEY);
            let list: SavedAccount[] = raw ? JSON.parse(raw) : [];
            if (!list.some((a) => a.id === newAccount.id)) {
              list.push(newAccount);
              localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
              setSavedAccounts(list);
            }
            setShowAddModal(false);
            window.location.reload();
          }}
          existingAccounts={savedAccounts}
        />
      )}
    </div>
  );
}

function AddAccountModal({
  onClose,
  onAccountAdded,
  existingAccounts,
}: {
  onClose: () => void;
  onAccountAdded: (account: SavedAccount) => void;
  existingAccounts: SavedAccount[];
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [availableUsers, setAvailableUsers] = useState<any[]>([]);

  // Fetch available platform users (helpful for testing and dev switching)
  useEffect(() => {
    async function fetchAvailable() {
      try {
        const res = await fetch('/api/auth/switch-account');
        const json = await res.json();
        if (res.ok && Array.isArray(json.users)) {
          setAvailableUsers(json.users);
        }
      } catch {
        // optional feature
      }
    }
    fetchAvailable();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please provide email/username and password.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/switch-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add',
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to sign in and add account.');
      }

      if (data.requiresTwoFactor) {
        throw new Error('2FA is required for this account. Please sign in via the full login page.');
      }

      onAccountAdded({
        id: data.user.id || data.user._id,
        name: data.user.name,
        username: data.user.username,
        email: data.user.email,
        avatarUrl: data.user.avatarUrl,
        token: data.token,
      });
    } catch (err: any) {
      setError(err.message || 'Failed to add account');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAdd = async (u: any) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/switch-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'switch',
          userId: u.id,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to switch');
      }

      onAccountAdded({
        id: data.user.id || data.user._id,
        name: data.user.name,
        username: data.user.username,
        email: data.user.email,
        avatarUrl: data.user.avatarUrl,
        token: data.token,
      });
    } catch (err: any) {
      setError(err.message || 'Failed to add account');
      setLoading(false);
    }
  };

  // Filter out accounts already in the switcher
  const unaddedUsers = availableUsers.filter(
    (u) => !existingAccounts.some((existing) => existing.id === u.id)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 leading-tight">Add account</h3>
              <p className="text-xs text-slate-400">
                Sign in to switch between accounts just like GitHub
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl flex items-center gap-2.5 text-xs text-rose-600">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Credentials Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email or Username
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com or @username"
                required
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing in…</span>
              </>
            ) : (
              <span>Sign in and add account</span>
            )}
          </button>
        </form>

        {/* Quick-add available accounts in dev/system */}
        {unaddedUsers.length > 0 && (
          <div className="pt-2 border-t border-slate-100">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Available accounts on this system
            </div>
            <div className="space-y-1 max-h-36 overflow-y-auto">
              {unaddedUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleQuickAdd(u)}
                  disabled={loading}
                  className="w-full flex items-center justify-between p-2 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {u.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={u.avatarUrl}
                        alt=""
                        className="w-6 h-6 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                        {getInitials(u.name)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 truncate">{u.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">@{u.username}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] shrink-0 ml-2">
                    <span>Add</span>
                    <ArrowRight className="w-3 h-3" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
