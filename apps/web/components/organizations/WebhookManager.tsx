'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  WebhookSubscriptionResponse,
  WebhookDeliveryResponse,
  WebhookStatus,
} from '@klyro/types';
import {
  Webhook,
  Plus,
  Play,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  Clock,
  Code2,
  ExternalLink,
  ShieldCheck,
  X,
  ChevronRight,
  Send,
} from 'lucide-react';

interface WebhookManagerProps {
  organizationId: string;
  organizationName?: string;
}

const AVAILABLE_EVENTS = [
  { key: '*', label: 'All Events (*)', category: 'Wildcard' },
  { key: 'task.created', label: 'task.created', category: 'Tasks' },
  { key: 'task.completed', label: 'task.completed', category: 'Tasks' },
  { key: 'task.updated', label: 'task.updated', category: 'Tasks' },
  { key: 'sprint.created', label: 'sprint.created', category: 'Sprints' },
  { key: 'sprint.started', label: 'sprint.started', category: 'Sprints' },
  { key: 'sprint.completed', label: 'sprint.completed', category: 'Sprints' },
  { key: 'project.created', label: 'project.created', category: 'Projects' },
  { key: 'project.updated', label: 'project.updated', category: 'Projects' },
  { key: 'comment.created', label: 'comment.created', category: 'Comments' },
  { key: 'team.member_added', label: 'team.member_added', category: 'Members' },
  { key: 'team.member_removed', label: 'team.member_removed', category: 'Members' },
];

export function WebhookManager({ organizationId, organizationName = 'Organization' }: WebhookManagerProps) {
  const [webhooks, setWebhooks] = useState<WebhookSubscriptionResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedWebhook, setSelectedWebhook] = useState<WebhookSubscriptionResponse | null>(null);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryResponse[]>([]);
  const [loadingDeliveries, setLoadingDeliveries] = useState(false);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeliveriesModal, setShowDeliveriesModal] = useState(false);
  const [selectedDelivery, setSelectedDelivery] = useState<WebhookDeliveryResponse | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [secret, setSecret] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>(['*']);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);
  const [copiedSecretId, setCopiedSecretId] = useState<string | null>(null);

  const fetchWebhooks = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/v1/organizations/${organizationId}/webhooks`);
      if (res.ok) {
        const data = await res.json();
        setWebhooks(data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    fetchWebhooks();
  }, [fetchWebhooks]);

  const fetchDeliveries = async (webhookId: string) => {
    try {
      setLoadingDeliveries(true);
      const res = await fetch(`/api/v1/organizations/${organizationId}/webhooks/${webhookId}/deliveries`);
      if (res.ok) {
        const data = await res.json();
        setDeliveries(data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDeliveries(false);
    }
  };

  const handleOpenDeliveries = (wh: WebhookSubscriptionResponse) => {
    setSelectedWebhook(wh);
    setShowDeliveriesModal(true);
    setSelectedDelivery(null);
    fetchDeliveries(wh.id);
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim() || selectedEvents.length === 0) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/webhooks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          url: url.trim(),
          secret: secret.trim() || undefined,
          events: selectedEvents,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to create webhook');
      }

      setShowAddModal(false);
      setName('');
      setUrl('');
      setSecret('');
      setSelectedEvents(['*']);
      setActionSuccessMessage('Webhook created successfully.');
      setTimeout(() => setActionSuccessMessage(null), 4000);
      await fetchWebhooks();
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteWebhook = async (webhookId: string) => {
    if (!confirm('Are you sure you want to delete this webhook endpoint and its delivery logs?')) return;
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/webhooks/${webhookId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await fetchWebhooks();
        if (selectedWebhook?.id === webhookId) {
          setShowDeliveriesModal(false);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleTestPing = async (webhookId: string) => {
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/webhooks/${webhookId}/test`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok) {
        setActionSuccessMessage(`Test ping sent! Status: ${data.data.statusCode || data.data.status}`);
        setTimeout(() => setActionSuccessMessage(null), 5000);
        await fetchWebhooks();
      } else {
        alert(data.error || 'Test ping failed');
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleRetryDelivery = async (webhookId: string, deliveryId: string) => {
    try {
      const res = await fetch(
        `/api/v1/organizations/${organizationId}/webhooks/${webhookId}/deliveries/${deliveryId}/retry`,
        { method: 'POST' }
      );
      if (res.ok) {
        await fetchDeliveries(webhookId);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const toggleEvent = (eventKey: string) => {
    if (eventKey === '*') {
      setSelectedEvents(['*']);
      return;
    }

    const withoutWildcard = selectedEvents.filter((e) => e !== '*');
    if (withoutWildcard.includes(eventKey)) {
      const next = withoutWildcard.filter((e) => e !== eventKey);
      setSelectedEvents(next.length === 0 ? ['*'] : next);
    } else {
      setSelectedEvents([...withoutWildcard, eventKey]);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSecretId(id);
    setTimeout(() => setCopiedSecretId(null), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100 rounded-xl border border-slate-800 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Webhook className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white tracking-tight">Webhooks & Event Outbox</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Deliver real-time events to external endpoints with HMAC-SHA256 signature verification and automatic retries.
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg shadow-sm transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Endpoint
        </button>
      </div>

      {actionSuccessMessage && (
        <div className="mx-6 mt-4 p-3 bg-emerald-950/40 border border-emerald-800/50 rounded-lg text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{actionSuccessMessage}</span>
        </div>
      )}

      {/* Webhook Endpoints List */}
      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center h-48 text-xs text-slate-500">
            Loading webhook subscriptions...
          </div>
        ) : webhooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center p-6 border border-dashed border-slate-800 rounded-xl bg-slate-950/30">
            <Webhook className="w-12 h-12 text-slate-600 mb-3" />
            <h3 className="text-sm font-semibold text-slate-300">No webhook endpoints configured</h3>
            <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4">
              Connect external services like CI/CD runners, Slack, PagerDuty, or custom backends by subscribing to events.
            </p>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg transition"
            >
              Add First Endpoint
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {webhooks.map((wh) => (
              <div
                key={wh.id}
                className="p-5 bg-slate-950/50 border border-slate-800 rounded-xl hover:border-slate-700 transition"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-white">{wh.name}</h4>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider border ${
                          wh.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : wh.status === 'failing'
                            ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {wh.status}
                      </span>
                      {wh.consecutiveFailures > 0 && (
                        <span className="text-[10px] text-rose-400 bg-rose-950/60 px-2 py-0.5 rounded border border-rose-800/40">
                          {wh.consecutiveFailures} consecutive failure{wh.consecutiveFailures > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-slate-400 mt-1 break-all">{wh.url}</p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleTestPing(wh.id)}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white text-xs rounded-lg border border-slate-700 transition"
                      title="Send test ping event"
                    >
                      <Send className="w-3 h-3 text-indigo-400" />
                      Test Ping
                    </button>

                    <button
                      onClick={() => handleOpenDeliveries(wh)}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white text-xs rounded-lg border border-slate-700 transition"
                    >
                      <Clock className="w-3 h-3 text-amber-400" />
                      Deliveries
                    </button>

                    <button
                      onClick={() => handleDeleteWebhook(wh.id)}
                      className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition"
                      title="Delete endpoint"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Secret and Events */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-900 text-xs">
                  <div>
                    <span className="text-slate-400 block mb-1">Subscribed Events:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {wh.events.map((ev) => (
                        <span
                          key={ev}
                          className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 font-mono text-[11px]"
                        >
                          {ev}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-slate-400 block mb-1">Signing Secret (HMAC-SHA256):</span>
                    <div className="flex items-center gap-2">
                      <code className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300 font-mono text-xs">
                        {wh.secret ? wh.secret : wh.secretPreview}
                      </code>
                      <button
                        onClick={() => copyToClipboard(wh.secret || wh.secretPreview, wh.id)}
                        className="p-1 text-slate-400 hover:text-white transition"
                        title="Copy secret"
                      >
                        {copiedSecretId === wh.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Webhook Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-white">Add Webhook Endpoint</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateWebhook} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Endpoint Name</label>
                <input
                  type="text"
                  required
                  placeholder="CI Build Dispatcher / Slack Bot"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Target URL</label>
                <input
                  type="url"
                  required
                  placeholder="https://api.acme.com/webhooks/klyro"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Signing Secret (optional, auto-generated if left blank)
                </label>
                <input
                  type="text"
                  placeholder="whsec_..."
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">Events to send</label>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-slate-950 border border-slate-800 rounded-lg">
                  {AVAILABLE_EVENTS.map((ev) => (
                    <label
                      key={ev.key}
                      className="flex items-center gap-2 p-1.5 hover:bg-slate-900 rounded cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={selectedEvents.includes(ev.key)}
                        onChange={() => toggleEvent(ev.key)}
                        className="rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-0"
                      />
                      <span className="text-slate-300 font-mono text-[11px]">{ev.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {errorMessage && (
                <div className="p-2.5 bg-rose-950/40 border border-rose-800/50 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg shadow-sm transition disabled:opacity-50"
                >
                  {isSubmitting ? 'Creating...' : 'Create Endpoint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deliveries History Modal */}
      {showDeliveriesModal && selectedWebhook && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-3xl w-full p-6 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-white">Delivery History: {selectedWebhook.name}</h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">{selectedWebhook.url}</p>
              </div>
              <button onClick={() => setShowDeliveriesModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4">
              {loadingDeliveries ? (
                <div className="flex items-center justify-center h-48 text-xs text-slate-500">
                  Loading deliveries...
                </div>
              ) : deliveries.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-600">
                  No delivery attempts recorded for this endpoint yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {deliveries.map((del) => (
                    <div
                      key={del.id}
                      className="p-3 bg-slate-950 border border-slate-800 rounded-lg hover:border-slate-700 transition"
                    >
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                              del.status === 'success'
                                ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/50'
                                : 'bg-rose-950/80 text-rose-400 border border-rose-800/50'
                            }`}
                          >
                            {del.statusCode ? `HTTP ${del.statusCode}` : del.status.toUpperCase()}
                          </span>
                          <span className="text-xs font-mono text-slate-200">{del.event}</span>
                        </div>

                        <div className="flex items-center gap-3 text-xs text-slate-400">
                          {del.durationMs && <span>{del.durationMs}ms</span>}
                          <span>Attempt {del.attempt}/{del.maxAttempts}</span>
                          <button
                            onClick={() => handleRetryDelivery(selectedWebhook.id, del.id)}
                            className="flex items-center gap-1 px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] transition"
                            title="Retry event delivery"
                          >
                            <RefreshCw className="w-3 h-3 text-indigo-400" />
                            Retry
                          </button>
                        </div>
                      </div>

                      {del.error && (
                        <p className="text-[11px] text-rose-400 mt-1 font-mono">{del.error}</p>
                      )}

                      <div className="mt-2 pt-2 border-t border-slate-900 flex justify-between text-[10px] text-slate-500">
                        <span>{new Date(del.createdAt).toLocaleString()}</span>
                        {del.nextRetryAt && (
                          <span className="text-amber-400">
                            Next retry: {new Date(del.nextRetryAt).toLocaleTimeString()}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
