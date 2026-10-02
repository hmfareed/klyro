'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Cpu,
  ShieldCheck,
  Zap,
  TrendingUp,
  AlertCircle,
  Check,
  Save,
  Loader2,
  RefreshCw,
  Sliders,
  Flame,
  CheckCircle2,
} from 'lucide-react';
import type { AiSettings } from '@klyro/core';

export default function AdminAiSettingsPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const [orgId, setOrgId] = useState<string>('');
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [enabled, setEnabled] = useState(true);
  const [dailyTokenLimit, setDailyTokenLimit] = useState(150000);

  useEffect(() => {
    params.then((p) => {
      setOrgId(p.organizationId);
      loadSettings(p.organizationId);
    });
  }, [params]);

  const loadSettings = async (id: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/admin/ai/settings?workspaceId=${id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load AI settings');
      setSettings(json.data);
      setEnabled(json.data.enabled);
      setDailyTokenLimit(json.data.dailyTokenLimit);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSaveSuccess(false);

    try {
      const res = await fetch('/api/v1/admin/ai/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: orgId,
          enabled,
          dailyTokenLimit,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save AI settings');

      setSettings(json.data);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-8 px-6 space-y-8 font-sans">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-slate-200 dark:border-line-soft pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-ink-primary">
              AI Settings & Token Budgets
            </h1>
          </div>
          <p className="text-xs text-slate-500">
            Configure LLM providers, token limits, and AI capabilities for your organization.
          </p>
        </div>

        <button
          onClick={() => loadSettings(orgId)}
          disabled={isLoading}
          className="p-2 border border-slate-200 dark:border-line-soft rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition"
          title="Refresh status"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-2xl flex items-center gap-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
          <span className="text-xs font-medium">Loading AI configuration...</span>
        </div>
      ) : settings ? (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Active Provider Card */}
          <div className="bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Cpu className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-ink-primary">
                  Active LLM Provider
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                <span className="w-2 h-2 rounded-full bg-purple-600 animate-pulse" />
                {settings.activeProvider}
              </span>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Klyro cascades providers in priority order:{' '}
              <strong className="text-slate-700 dark:text-slate-300">NVIDIA NIM → OpenAI → Google Gemini → Anthropic Claude</strong>.
              Set keys in your environment to switch or fallback automatically.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {[
                { name: 'NVIDIA NIM', key: 'NVIDIA_API_KEY' },
                { name: 'OpenAI', key: 'OPENAI_API_KEY' },
                { name: 'Google Gemini', key: 'GEMINI_API_KEY' },
                { name: 'Anthropic Claude', key: 'ANTHROPIC_API_KEY' },
              ].map((p) => {
                const isConfigured = settings.configuredProviders.includes(p.name);
                return (
                  <div
                    key={p.name}
                    className={`p-3 rounded-xl border text-xs flex flex-col justify-between gap-1.5 ${
                      isConfigured
                        ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20'
                        : 'border-slate-200 bg-slate-50/50 dark:border-line-soft dark:bg-surface-sunken opacity-60'
                    }`}
                  >
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{p.name}</span>
                    <span
                      className={`text-[10px] font-bold ${
                        isConfigured ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {isConfigured ? 'Configured' : 'Not set'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daily Token Budget & Usage */}
          <div className="bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Flame className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-ink-primary">
                    Daily Token Budget
                  </h3>
                  <p className="text-xs text-slate-500">Resets daily at midnight UTC</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-slate-900 dark:text-ink-primary">
                  {settings.currentDailyUsage.toLocaleString()} / {dailyTokenLimit.toLocaleString()} tokens
                </span>
                <span className="block text-[10px] text-slate-400">{settings.usagePercentage}% used</span>
              </div>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  settings.usagePercentage > 90
                    ? 'bg-red-500'
                    : settings.usagePercentage > 70
                    ? 'bg-amber-500'
                    : 'bg-purple-600'
                }`}
                style={{ width: `${settings.usagePercentage}%` }}
              />
            </div>

            {/* Daily limit input */}
            <div className="space-y-2 pt-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Adjust Daily Token Limit
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={1000}
                  step={5000}
                  value={dailyTokenLimit}
                  onChange={(e) => setDailyTokenLimit(Number(e.target.value))}
                  className="w-48 text-xs px-3 py-2 border border-slate-200 dark:border-line-soft bg-white dark:bg-surface rounded-xl text-slate-900 dark:text-ink-primary focus:outline-none focus:border-purple-500 font-mono"
                />
                <div className="flex gap-1.5">
                  {[50000, 150000, 500000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDailyTokenLimit(preset)}
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-line-soft hover:bg-slate-50 dark:hover:bg-slate-800 transition text-slate-600 dark:text-slate-400"
                    >
                      {(preset / 1000).toFixed(0)}k
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Master Enable/Disable Toggle */}
          <div className="bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-2xl p-6 shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-purple-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-ink-primary">
                  Enable AI Suite
                </h3>
              </div>
              <p className="text-xs text-slate-500">
                Turn off to disable all AI panels, automations, and LLM queries across the workspace.
              </p>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600" />
            </label>
          </div>

          {/* Save Button */}
          <div className="flex items-center justify-between pt-2">
            {saveSuccess && (
              <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1.5">
                <Check className="w-4 h-4" /> Settings saved successfully!
              </span>
            )}
            <div className="ml-auto">
              <button
                type="submit"
                disabled={isSaving}
                className="flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-sm"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save Changes</span>
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </div>
  );
}
