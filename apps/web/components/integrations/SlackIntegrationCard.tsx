'use client';

import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
  Trash2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Terminal,
  ShieldCheck,
  Bell,
  Sparkles,
} from 'lucide-react';

interface SlackConfig {
  id?: string;
  workspaceId: string;
  projectId?: string | null;
  webhookUrl: string;
  channel: string;
  enabled: boolean;
  notifyOnTaskCreated: boolean;
  notifyOnTaskCompleted: boolean;
  notifyOnMeetingStarted: boolean;
  notifyOnDeploymentFailed: boolean;
}

interface SlackIntegrationCardProps {
  workspaceId?: string;
  projectId?: string | null;
  onConfigChange?: () => void;
}

export function SlackIntegrationCard({
  workspaceId,
  projectId,
  onConfigChange,
}: SlackIntegrationCardProps) {
  const [config, setConfig] = useState<SlackConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  // Form State
  const [webhookUrl, setWebhookUrl] = useState('');
  const [channel, setChannel] = useState('#general');
  const [enabled, setEnabled] = useState(true);
  const [notifyOnTaskCreated, setNotifyOnTaskCreated] = useState(true);
  const [notifyOnTaskCompleted, setNotifyOnTaskCompleted] = useState(true);
  const [notifyOnMeetingStarted, setNotifyOnMeetingStarted] = useState(true);
  const [notifyOnDeploymentFailed, setNotifyOnDeploymentFailed] = useState(true);

  useEffect(() => {
    fetchConfig();
  }, [workspaceId, projectId]);

  const fetchConfig = async () => {
    if (!workspaceId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setErrorMsg(null);
      const url = `/api/v1/workspaces/${workspaceId}/integrations/slack${
        projectId ? `?projectId=${projectId}` : ''
      }`;
      const res = await fetch(url);
      if (res.ok) {
        const j = await res.json();
        if (j.data) {
          setConfig(j.data);
          setWebhookUrl(j.data.webhookUrl || '');
          setChannel(j.data.channel || '#general');
          setEnabled(j.data.enabled ?? true);
          setNotifyOnTaskCreated(j.data.notifyOnTaskCreated ?? true);
          setNotifyOnTaskCompleted(j.data.notifyOnTaskCompleted ?? true);
          setNotifyOnMeetingStarted(j.data.notifyOnMeetingStarted ?? true);
          setNotifyOnDeploymentFailed(j.data.notifyOnDeploymentFailed ?? true);
        } else {
          setConfig(null);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl.trim()) {
      setErrorMsg('Slack Incoming Webhook URL is required.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setTestResult(null);

    try {
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/integrations/slack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: projectId || null,
          webhookUrl: webhookUrl.trim(),
          channel: channel.trim() || '#general',
          enabled,
          notifyOnTaskCreated,
          notifyOnTaskCompleted,
          notifyOnMeetingStarted,
          notifyOnDeploymentFailed,
        }),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || 'Failed to save Slack settings');
      }

      const j = await res.json();
      setConfig(j.data);
      setSuccessMsg('Slack integration settings saved successfully!');
      onConfigChange?.();
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error saving Slack configuration');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    setErrorMsg(null);

    try {
      const url = `/api/v1/workspaces/${workspaceId}/integrations/slack/test${
        projectId ? `?projectId=${projectId}` : ''
      }`;
      const res = await fetch(url, { method: 'POST' });
      const j = await res.json();

      if (!res.ok) {
        throw new Error(j.error || 'Failed to deliver test message');
      }

      setTestResult({ success: true, message: j.message || 'Delivered to Slack!' });
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Webhook failed. Verify your Incoming Webhook URL.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect Slack from this workspace?')) return;

    try {
      const url = `/api/v1/workspaces/${workspaceId}/integrations/slack${
        projectId ? `?projectId=${projectId}` : ''
      }`;
      await fetch(url, { method: 'DELETE' });
      setConfig(null);
      setWebhookUrl('');
      setChannel('#general');
      setSuccessMsg('Slack integration disconnected');
      onConfigChange?.();
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to disconnect');
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 shadow-xs animate-pulse">
        <div className="h-6 w-36 bg-slate-200 dark:bg-zinc-800 rounded-md mb-4" />
        <div className="h-10 bg-slate-100 dark:bg-zinc-800/60 rounded-xl" />
      </div>
    );
  }

  const isConnected = !!config?.webhookUrl;

  return (
    <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-xs overflow-hidden transition-all">
      {/* Header */}
      <div className="p-6 border-b border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50 dark:bg-zinc-900/50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#4A154B] flex items-center justify-center shadow-xs flex-shrink-0">
            <svg className="w-5 h-5" viewBox="0 0 127 127" fill="none">
              <path d="M27.2 79.5c0 7.5-6.1 13.6-13.6 13.6C6.1 93.1 0 87 0 79.5s6.1-13.6 13.6-13.6h13.6v13.6z" fill="#E01E5A"/>
              <path d="M34 79.5c0-7.5 6.1-13.6 13.6-13.6s13.6 6.1 13.6 13.6v34c0 7.5-6.1 13.6-13.6 13.6s-13.6-6.1-13.6-13.6v-34z" fill="#E01E5A"/>
              <path d="M47.6 27.2c-7.5 0-13.6-6.1-13.6-13.6C34 6.1 40.1 0 47.6 0s13.6 6.1 13.6 13.6v13.6H47.6z" fill="#36C5F0"/>
              <path d="M47.6 34c7.5 0 13.6 6.1 13.6 13.6s-6.1 13.6-13.6 13.6H13.6C6.1 61.2 0 55.1 0 47.6s6.1-13.6 13.6-13.6h34z" fill="#36C5F0"/>
              <path d="M99.8 47.6c0-7.5 6.1-13.6 13.6-13.6 7.5 0 13.6 6.1 13.6 13.6s-6.1 13.6-13.6 13.6H99.8V47.6z" fill="#2EB67D"/>
              <path d="M93 47.6c0 7.5-6.1 13.6-13.6 13.6s-13.6-6.1-13.6-13.6V13.6C79.4 6.1 85.5 0 93 0s13.6 6.1 13.6 13.6v34z" fill="#2EB67D"/>
              <path d="M79.4 99.8c7.5 0 13.6 6.1 13.6 13.6 0 7.5-6.1 13.6-13.6 13.6s-13.6-6.1-13.6-13.6V99.8h13.6z" fill="#ECB22E"/>
              <path d="M79.4 93c-7.5 0-13.6-6.1-13.6-13.6s6.1-13.6 13.6-13.6h34c7.5 0 13.6 6.1 13.6 13.6s-6.1 13.6-13.6 13.6h-34z" fill="#ECB22E"/>
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">Slack Notifications</h3>
              {isConnected ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Connected
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
                  Not Configured
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Deliver automated task updates, live meeting links, and deployment failures to your Slack channels.
            </p>
          </div>
        </div>

        {isConnected && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-semibold rounded-xl transition disabled:opacity-50"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Send Test</span>
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
              title="Disconnect Slack"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Messages */}
      {successMsg && (
        <div className="mx-6 mt-4 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mx-6 mt-4 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {testResult && (
        <div
          className={`mx-6 mt-4 p-3 rounded-xl text-xs flex items-center gap-2 border ${
            testResult.success
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          {testResult.success ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
          )}
          <span>{testResult.message}</span>
        </div>
      )}

      {/* Main Settings Form */}
      <form onSubmit={handleSave} className="p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1.5">
              Incoming Webhook URL <span className="text-rose-500">*</span>
            </label>
            <input
              type="url"
              placeholder="https://hooks.slack.com/services/T.../B.../..."
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              className="w-full bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-primary focus:bg-white dark:focus:bg-zinc-800"
              required
            />
            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1">
              Create an Incoming Webhook in your Slack App or Custom Integrations.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1.5">
              Default Channel Name
            </label>
            <input
              type="text"
              placeholder="#general or #klyro-alerts"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="w-full bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-primary focus:bg-white dark:focus:bg-zinc-800"
            />
            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1">
              Display channel label for message context.
            </p>
          </div>
        </div>

        {/* Event Triggers */}
        <div className="space-y-3 pt-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Notification Event Triggers (§10)
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Task Created */}
            <label className="flex items-start gap-3 p-3 bg-slate-50/70 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 rounded-xl cursor-pointer hover:bg-slate-100/60 dark:hover:bg-zinc-800 transition">
              <input
                type="checkbox"
                checked={notifyOnTaskCreated}
                onChange={(e) => setNotifyOnTaskCreated(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-primary focus:ring-primary"
              />
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 block">
                  🎯 Task Created
                </span>
                <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Post Block Kit card when a new task is created with direct link
                </span>
              </div>
            </label>

            {/* Task Completed */}
            <label className="flex items-start gap-3 p-3 bg-slate-50/70 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 rounded-xl cursor-pointer hover:bg-slate-100/60 dark:hover:bg-zinc-800 transition">
              <input
                type="checkbox"
                checked={notifyOnTaskCompleted}
                onChange={(e) => setNotifyOnTaskCompleted(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-primary focus:ring-primary"
              />
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 block">
                  ✅ Task Completed
                </span>
                <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Notify channel when a team task is marked as done
                </span>
              </div>
            </label>

            {/* Meeting Started */}
            <label className="flex items-start gap-3 p-3 bg-slate-50/70 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 rounded-xl cursor-pointer hover:bg-slate-100/60 dark:hover:bg-zinc-800 transition">
              <input
                type="checkbox"
                checked={notifyOnMeetingStarted}
                onChange={(e) => setNotifyOnMeetingStarted(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-primary focus:ring-primary"
              />
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 block">
                  📹 Meeting Live Room
                </span>
                <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Post video meeting room link when a native Klyro meeting starts
                </span>
              </div>
            </label>

            {/* Deployment Failed */}
            <label className="flex items-start gap-3 p-3 bg-slate-50/70 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 rounded-xl cursor-pointer hover:bg-slate-100/60 dark:hover:bg-zinc-800 transition">
              <input
                type="checkbox"
                checked={notifyOnDeploymentFailed}
                onChange={(e) => setNotifyOnDeploymentFailed(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-primary focus:ring-primary"
              />
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 block">
                  🚨 Deployment Failed
                </span>
                <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Post high-priority alert when a CI/CD build fails
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Global Enable Checkbox */}
        <label className="flex items-center gap-2 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="rounded border-slate-300 text-primary focus:ring-primary"
          />
          <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
            Enable Slack integration for this workspace
          </span>
        </label>

        {/* Footer Buttons */}
        <div className="pt-4 flex items-center justify-between border-t border-slate-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setShowGuide(!showGuide)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Slash Command Setup Guide</span>
            {showGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <button
            type="submit"
            disabled={saving || !webhookUrl.trim()}
            className="px-5 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-xs disabled:opacity-50 transition flex items-center gap-1.5"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Save Configuration</span>
          </button>
        </div>
      </form>

      {/* Slack Slash Command Guide */}
      {showGuide && (
        <div className="p-6 bg-slate-900 text-slate-200 border-t border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-white font-bold text-xs">
            <Terminal className="w-4 h-4 text-emerald-400" />
            <span>Interactive Slack Slash Commands (/klyro)</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            You can create Klyro tasks directly from Slack by configuring a Slash Command in your Slack App settings:
          </p>
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-300">Command Request URL:</div>
            <code className="block bg-slate-800 border border-slate-700 text-emerald-300 text-xs font-mono p-2.5 rounded-xl break-all">
              {typeof window !== 'undefined' ? window.location.origin : ''}/api/v1/integrations/slack/commands?workspaceId={workspaceId}
            </code>
          </div>
          <div className="space-y-1 text-xs text-slate-400 pt-1">
            <div className="font-semibold text-slate-300">Supported Commands:</div>
            <div>• <code className="text-emerald-300">/klyro create Refactor authentication modal</code></div>
            <div>• <code className="text-emerald-300">/klyro create Fix payment gateway timeout !urgent</code></div>
            <div>• <code className="text-emerald-300">/klyro help</code> - Lists available Slack commands</div>
          </div>
        </div>
      )}
    </div>
  );
}
