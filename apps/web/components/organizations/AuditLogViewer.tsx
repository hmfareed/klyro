'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  Search,
  Filter,
  Download,
  RefreshCw,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Globe,
  Monitor,
  FileSpreadsheet,
  FileJson,
  X,
  ChevronLeft,
  ChevronRight,
  Shield,
} from 'lucide-react';

interface AuditLogViewerProps {
  organizationId: string;
  organizationName?: string;
}

interface AuditLogItem {
  id?: string;
  _id?: string;
  event: string;
  status: 'success' | 'failure';
  actor?: {
    userId?: string;
    emailMasked?: string;
    ipMasked?: string;
    userAgent?: string;
  };
  target?: {
    type?: string;
    id?: string;
    name?: string;
  };
  metadata?: Record<string, any>;
  createdAt: string;
}

const COMMON_EVENTS = [
  'AUTH_LOGIN',
  'AUTH_LOGOUT',
  'AUTH_PASSWORD_RESET',
  'AUTH_MFA_ENABLED',
  'AUTH_MFA_DISABLED',
  'SSO_LOGIN',
  'SSO_CONFIG_UPDATED',
  'API_KEY_CREATED',
  'API_KEY_REVOKED',
  'USER_INVITED',
  'USER_ROLE_CHANGED',
  'USER_REMOVED',
  'WORKSPACE_DELETED',
  'PROJECT_DELETED',
  'WEBHOOK_CREATED',
  'DATA_EXPORT_REQUESTED',
];

export function AuditLogViewer({ organizationId, organizationName = 'Organization' }: AuditLogViewerProps) {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEvent, setSelectedEvent] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Selected Log Modal
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('page', page.toString());
      params.set('limit', '25');
      if (searchTerm) params.set('search', searchTerm);
      if (selectedEvent) params.set('event', selectedEvent);
      if (selectedStatus) params.set('status', selectedStatus);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const res = await fetch(`/api/v1/organizations/${organizationId}/audit-logs?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.data.logs || []);
        setTotal(data.data.total || 0);
        setTotalPages(data.data.totalPages || 1);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [organizationId, page, searchTerm, selectedEvent, selectedStatus, startDate, endDate]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchLogs();
  };

  const handleExport = (format: 'csv' | 'json') => {
    const params = new URLSearchParams();
    params.set('format', format);
    if (searchTerm) params.set('search', searchTerm);
    if (selectedEvent) params.set('event', selectedEvent);
    if (selectedStatus) params.set('status', selectedStatus);
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);

    window.open(`/api/v1/organizations/${organizationId}/audit-logs/export?${params.toString()}`, '_blank');
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100 rounded-xl border border-slate-800 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Shield className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-white tracking-tight">Audit Logs & Compliance</h2>
              <span className="text-[10px] px-2 py-0.5 rounded font-mono font-semibold bg-indigo-950/60 text-indigo-300 border border-indigo-800/40">
                SOC 2 TYPE II READY
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Immutable audit trail of authentication, identity changes, data access, and administrative actions.
            </p>
          </div>
        </div>

        {/* Export buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleExport('csv')}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 transition"
            title="Download CSV report"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            Export CSV
          </button>
          <button
            onClick={() => handleExport('json')}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 transition"
            title="Download JSON report"
          >
            <FileJson className="w-3.5 h-3.5 text-indigo-400" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="px-6 py-3 bg-slate-950/40 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-sm">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by event, actor email, or target..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {/* Event filter */}
          <select
            value={selectedEvent}
            onChange={(e) => {
              setSelectedEvent(e.target.value);
              setPage(1);
            }}
            className="bg-slate-900 border border-slate-800 text-slate-300 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-500"
          >
            <option value="">All Events</option>
            {COMMON_EVENTS.map((ev) => (
              <option key={ev} value={ev}>
                {ev}
              </option>
            ))}
          </select>

          {/* Status filter */}
          <select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }}
            className="bg-slate-900 border border-slate-800 text-slate-300 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
          </select>

          <button
            onClick={() => {
              setSearchTerm('');
              setSelectedEvent('');
              setSelectedStatus('');
              setStartDate('');
              setEndDate('');
              setPage(1);
            }}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
            title="Reset filters"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Log Table */}
      <div className="flex-1 overflow-x-auto overflow-y-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 text-[11px] font-medium uppercase tracking-wider">
              <th className="py-3 px-6">Timestamp</th>
              <th className="py-3 px-4">Event</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Actor</th>
              <th className="py-3 px-4">Target</th>
              <th className="py-3 px-6 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-850">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-500">
                  Loading audit logs...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-500">
                  No audit log entries match your filter criteria.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id || log._id} className="hover:bg-slate-800/40 transition group">
                  <td className="py-3.5 px-6 whitespace-nowrap font-mono text-slate-400 text-[11px]">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-indigo-300 font-mono text-[11px]">
                      {log.event}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {log.status === 'success' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Success
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-rose-400 font-medium">
                        <XCircle className="w-3.5 h-3.5" />
                        Failure
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-col">
                      <span className="text-slate-200 font-medium">{log.actor?.emailMasked || 'System'}</span>
                      <span className="text-[10px] text-slate-500 font-mono">{log.actor?.ipMasked || 'Internal IP'}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    {log.target?.name || log.target?.type ? (
                      <div className="flex flex-col">
                        <span className="text-slate-200">{log.target.name || log.target.id}</span>
                        <span className="text-[10px] text-slate-500 uppercase">{log.target.type}</span>
                      </div>
                    ) : (
                      <span className="text-slate-600">—</span>
                    )}
                  </td>
                  <td className="py-3.5 px-6 text-right whitespace-nowrap">
                    <button
                      onClick={() => setSelectedLog(log)}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition text-xs flex items-center gap-1 ml-auto"
                    >
                      <Eye className="w-3 h-3 text-indigo-400" />
                      Inspect
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
        <div>
          Showing {logs.length} of <span className="font-semibold text-slate-200">{total}</span> total events
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Log Detail Drawer Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-2xl w-full p-6 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded bg-slate-950 border border-slate-800 font-mono text-xs font-semibold text-indigo-400">
                  {selectedLog.event}
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded font-medium ${
                    selectedLog.status === 'success'
                      ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/40'
                      : 'bg-rose-950/60 text-rose-400 border border-rose-800/40'
                  }`}
                >
                  {selectedLog.status.toUpperCase()}
                </span>
              </div>
              <button onClick={() => setSelectedLog(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs">
              {/* Core Information */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-950 rounded-lg border border-slate-800">
                <div>
                  <span className="text-slate-500 block mb-0.5">Timestamp (UTC):</span>
                  <span className="font-mono text-slate-200">{new Date(selectedLog.createdAt).toISOString()}</span>
                </div>
                <div>
                  <span className="text-slate-500 block mb-0.5">Event ID:</span>
                  <span className="font-mono text-slate-400">{selectedLog.id || selectedLog._id}</span>
                </div>
              </div>

              {/* Actor details */}
              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-2">
                <div className="font-semibold text-slate-300">Actor Context</div>
                <div className="grid grid-cols-2 gap-2 text-slate-400">
                  <div>
                    <span className="text-slate-500 block">User Email:</span>
                    <span className="text-slate-200">{selectedLog.actor?.emailMasked || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">IP Address:</span>
                    <span className="text-slate-200 font-mono">{selectedLog.actor?.ipMasked || 'N/A'}</span>
                  </div>
                </div>
                {selectedLog.actor?.userAgent && (
                  <div>
                    <span className="text-slate-500 block">User Agent:</span>
                    <span className="text-slate-300 font-mono text-[11px] break-all">{selectedLog.actor.userAgent}</span>
                  </div>
                )}
              </div>

              {/* Target details */}
              {selectedLog.target && (
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-2">
                  <div className="font-semibold text-slate-300">Target Resource</div>
                  <div className="grid grid-cols-2 gap-2 text-slate-400">
                    <div>
                      <span className="text-slate-500 block">Target Type:</span>
                      <span className="text-slate-200 font-mono uppercase">{selectedLog.target.type || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Target Name:</span>
                      <span className="text-slate-200">{selectedLog.target.name || selectedLog.target.id || 'N/A'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Metadata */}
              <div>
                <span className="font-semibold text-slate-300 block mb-1.5">Sanitized Metadata</span>
                <pre className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-56">
                  {JSON.stringify(selectedLog.metadata || {}, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
