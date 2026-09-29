'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  Key,
  ExternalLink,
  Copy,
  Check,
  AlertTriangle,
  Loader2,
  Building,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import type { SsoConfigResponse, IdpProviderType } from '@klyro/types';

interface SsoConfigManagerProps {
  organizationId: string;
}

const IDP_PRESETS: { type: IdpProviderType; label: string; desc: string }[] = [
  { type: 'okta', label: 'Okta', desc: 'Enterprise Workforce Identity Cloud' },
  { type: 'azure_ad', label: 'Microsoft Entra ID', desc: 'Azure Active Directory' },
  { type: 'google_workspace', label: 'Google Workspace', desc: 'SAML via Google Cloud Identity' },
  { type: 'generic_saml', label: 'Custom SAML 2.0', desc: 'PingIdentity, OneLogin, Keycloak' },
];

export function SsoConfigManager({ organizationId }: SsoConfigManagerProps) {
  const [config, setConfig] = useState<SsoConfigResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Form states
  const [domain, setDomain] = useState('');
  const [idpType, setIdpType] = useState<IdpProviderType>('okta');
  const [entryPoint, setEntryPoint] = useState('');
  const [issuer, setIssuer] = useState('');
  const [cert, setCert] = useState('');
  const [enforceSso, setEnforceSso] = useState(false);
  const [jitProvisioning, setJitProvisioning] = useState(true);
  const [defaultRole, setDefaultRole] = useState<'member' | 'guest'>('member');
  const [status, setStatus] = useState<'active' | 'inactive' | 'testing'>('testing');

  const fetchConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/sso`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to load SSO configuration');
      if (json.data) {
        setConfig(json.data);
        setDomain(json.data.domain);
        setIdpType(json.data.idpType);
        setEntryPoint(json.data.entryPoint);
        setIssuer(json.data.issuer);
        setEnforceSso(json.data.enforceSso);
        setJitProvisioning(json.data.jitProvisioning);
        setDefaultRole(json.data.defaultRole);
        setStatus(json.data.status);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const copyToClipboard = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/sso`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: domain.toLowerCase().trim(),
          idpType,
          entryPoint: entryPoint.trim(),
          issuer: issuer.trim(),
          cert: cert.trim(),
          enforceSso,
          allowIdpInitiated: true,
          jitProvisioning,
          defaultRole,
          status,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message ?? json.error ?? 'Failed to save SSO configuration');
      }

      setConfig(json.data);
      setSuccessMsg('SSO configuration saved successfully!');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const spEntityId = config?.spEntityId || `${window.location.origin}/api/auth/sso/metadata`;
  const spAcsUrl = config?.spAcsUrl || `${window.location.origin}/api/auth/sso/callback`;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Shield className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          Single Sign-On (SAML 2.0 / SSO)
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Authenticate employees through your identity provider (Okta, Azure AD, or Google Workspace).
        </p>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
        </div>
      )}

      {!loading && (
        <>
          {/* SP Metadata box */}
          <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
              1. Klyro Service Provider (SP) Details
            </span>
            <p className="text-xs text-slate-500">
              Provide these endpoints to your Identity Provider when registering Klyro as a SAML application.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {/* SP Entity ID */}
              <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">SP Entity ID (Audience URI)</span>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-mono text-slate-800 dark:text-slate-200 truncate">{spEntityId}</code>
                  <button
                    onClick={() => copyToClipboard(spEntityId, 'spEntityId')}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded"
                    title="Copy Entity ID"
                  >
                    {copiedKey === 'spEntityId' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* ACS URL */}
              <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Assertion Consumer Service (ACS) URL</span>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-mono text-slate-800 dark:text-slate-200 truncate">{spAcsUrl}</code>
                  <button
                    onClick={() => copyToClipboard(spAcsUrl, 'spAcsUrl')}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded"
                    title="Copy ACS URL"
                  >
                    {copiedKey === 'spAcsUrl' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-1">
              <a
                href="/api/auth/sso/metadata"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <span>Download SP Metadata XML</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Configuration Form */}
          <form onSubmit={handleSave} className="space-y-4">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide block">
              2. Identity Provider (IdP) Configuration
            </span>

            {/* Provider Preset */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Identity Provider
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {IDP_PRESETS.map((p) => {
                  const isSelected = idpType === p.type;
                  return (
                    <button
                      key={p.type}
                      type="button"
                      onClick={() => setIdpType(p.type)}
                      className={`p-3 rounded-xl border text-left transition ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200 ring-2 ring-indigo-500/20'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-bold block">{p.label}</span>
                      <span className="text-[10px] text-slate-500 block mt-0.5">{p.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Domain */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Corporate Email Domain
              </label>
              <input
                type="text"
                required
                placeholder="acme.corp"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                className="w-full text-xs px-3.5 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Employees logging in with this email domain will be routed to your identity provider.
              </p>
            </div>

            {/* SSO URL */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                IdP Single Sign-On URL (Sign-In Endpoint)
              </label>
              <input
                type="url"
                required
                placeholder="https://dev-12345.okta.com/app/klyro/sso/saml"
                value={entryPoint}
                onChange={(e) => setEntryPoint(e.target.value)}
                className="w-full text-xs px-3.5 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>

            {/* Entity ID */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                IdP Issuer / Entity ID
              </label>
              <input
                type="text"
                required
                placeholder="http://www.okta.com/exk123456789"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                className="w-full text-xs px-3.5 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>

            {/* X.509 Certificate */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                IdP Public X.509 Certificate (PEM format)
              </label>
              <textarea
                rows={4}
                required
                placeholder="-----BEGIN CERTIFICATE-----&#10;MIIDpDCCAoygAwIBAgIGAX...&#10;-----END CERTIFICATE-----"
                value={cert}
                onChange={(e) => setCert(e.target.value)}
                className="w-full text-xs px-3.5 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500 font-mono resize-none"
              />
              {config?.certFingerprint && (
                <p className="text-[10px] text-slate-400 font-mono mt-1">
                  Active SHA-256 Fingerprint: {config.certFingerprint}
                </p>
              )}
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <label className="flex items-start gap-3 p-3.5 border border-slate-200 dark:border-slate-800 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={enforceSso}
                  onChange={(e) => setEnforceSso(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">Enforce SSO</span>
                  <span className="text-[11px] text-slate-500 block mt-0.5">
                    Block password login for users with this domain.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3.5 border border-slate-200 dark:border-slate-800 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={jitProvisioning}
                  onChange={(e) => setJitProvisioning(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">Just-In-Time (JIT)</span>
                  <span className="text-[11px] text-slate-500 block mt-0.5">
                    Automatically create accounts for new users on their first SSO login.
                  </span>
                </div>
              </label>
            </div>

            {/* Status & Default Role */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Environment Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  <option value="testing">Testing (SSO enabled alongside password)</option>
                  <option value="active">Active (Enforced across organization)</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Default Role for JIT Provisioned Users
                </label>
                <select
                  value={defaultRole}
                  onChange={(e) => setDefaultRole(e.target.value as any)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  <option value="member">Member</option>
                  <option value="guest">Guest</option>
                </select>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-3">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-sm transition"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save SSO Settings</span>
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
