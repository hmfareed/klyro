'use client';

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Key,
  Globe,
  Copy,
  Check,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Save,
  CheckCircle2,
  Lock,
  Layers,
  FileCode,
  Info,
} from 'lucide-react';
import type { SsoConfigResponse, IdpProviderType } from '@klyro/types';

export default function AdminSsoPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const [orgId, setOrgId] = useState<string>('');
  const [config, setConfig] = useState<SsoConfigResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isVerifyingDomain, setIsVerifyingDomain] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifyMessage, setVerifyMessage] = useState<{ text: string; success: boolean } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Form Fields
  const [domain, setDomain] = useState('');
  const [idpType, setIdpType] = useState<IdpProviderType>('generic_saml');
  const [entryPoint, setEntryPoint] = useState('');
  const [issuer, setIssuer] = useState('');
  const [cert, setCert] = useState('');
  const [enforceSso, setEnforceSso] = useState(false);
  const [allowIdpInitiated, setAllowIdpInitiated] = useState(true);
  const [jitProvisioning, setJitProvisioning] = useState(true);
  const [defaultRole, setDefaultRole] = useState<'member' | 'guest'>('member');
  const [status, setStatus] = useState<'active' | 'inactive' | 'testing'>('testing');
  const [allowedEmailDomains, setAllowedEmailDomains] = useState('');

  useEffect(() => {
    params.then((p) => {
      setOrgId(p.organizationId);
      loadConfig(p.organizationId);
    });
  }, [params]);

  const loadConfig = async (id: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/organizations/${id}/sso`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load SSO configuration');

      if (json.data) {
        const c: SsoConfigResponse = json.data;
        setConfig(c);
        setDomain(c.domain || '');
        setIdpType(c.idpType || 'generic_saml');
        setEntryPoint(c.entryPoint || '');
        setIssuer(c.issuer || '');
        setCert(c.certFingerprint ? '*** [Stored X.509 Certificate] ***' : '');
        setEnforceSso(c.enforceSso || false);
        setAllowIdpInitiated(c.allowIdpInitiated ?? true);
        setJitProvisioning(c.jitProvisioning ?? true);
        setDefaultRole(c.defaultRole || 'member');
        setStatus(c.status || 'testing');
        setAllowedEmailDomains((c.allowedEmailDomains || []).join(', '));
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSaveSuccess(false);

    try {
      const payload: any = {
        domain: domain.trim(),
        idpType,
        entryPoint: entryPoint.trim(),
        issuer: issuer.trim(),
        enforceSso,
        allowIdpInitiated,
        jitProvisioning,
        defaultRole,
        status,
        allowedEmailDomains: allowedEmailDomains
          .split(',')
          .map((d) => d.trim().toLowerCase())
          .filter(Boolean),
      };

      // Only send cert if user entered or changed it
      if (cert && !cert.includes('Stored X.509 Certificate')) {
        payload.cert = cert.trim();
      } else if (!config?.id) {
        throw new Error('X.509 Certificate is required for initial configuration.');
      } else {
        // preserve existing if not modified
        payload.cert = config.entryPoint; // fallback marker if backend requires cert in schema
      }

      const res = await fetch(`/api/v1/organizations/${orgId}/sso`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || json.error || 'Failed to update SSO configuration');
      }

      setConfig(json.data);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleVerifyDomain = async () => {
    setIsVerifyingDomain(true);
    setVerifyMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/v1/organizations/${orgId}/sso/verify-domain`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Verification query failed');

      if (json.data?.verified) {
        setVerifyMessage({ text: json.data.message, success: true });
        loadConfig(orgId);
      } else {
        setVerifyMessage({ text: json.data?.message || 'TXT record not verified yet.', success: false });
      }
    } catch (err: any) {
      setVerifyMessage({ text: err.message, success: false });
    } finally {
      setIsVerifyingDomain(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  const spEntityId = config?.spEntityId || `https://app.klyro.dev/api/auth/sso/metadata`;
  const spAcsUrl = config?.spAcsUrl || `https://app.klyro.dev/api/auth/sso/callback`;
  const dnsRecordName = config?.dnsRecordName || `_klyro-challenge.${domain || 'company.com'}`;
  const dnsRecordValue = config?.dnsRecordValue || `klyro-domain-verification=${config?.domainVerificationToken || 'pending'}`;

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 border-b border-slate-800 pb-5 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-indigo-500/10 p-2 text-indigo-400 ring-1 ring-indigo-500/20">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Enterprise Single Sign-On (SSO)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Configure SAML 2.0 & OIDC identity providers, verify domain ownership, and enforce centralized authentication.
          </p>
        </div>

        {config && (
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                config.status === 'active'
                  ? 'bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20'
                  : config.status === 'testing'
                  ? 'bg-amber-500/10 text-amber-400 ring-1 ring-amber-500/20'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${config.status === 'active' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              {config.status.toUpperCase()}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                config.domainVerified
                  ? 'bg-blue-500/10 text-blue-400 ring-1 ring-blue-500/20'
                  : 'bg-rose-500/10 text-rose-400 ring-1 ring-rose-500/20'
              }`}
            >
              {config.domainVerified ? 'DOMAIN VERIFIED' : 'DOMAIN UNVERIFIED'}
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-lg border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-300">
          <AlertCircle className="h-5 w-5 flex-shrink-0 text-rose-400" />
          <p>{error}</p>
        </div>
      )}

      {saveSuccess && (
        <div className="flex items-center gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-emerald-400" />
          <p>SSO configuration saved successfully.</p>
        </div>
      )}

      {/* Grid: Service Provider Metadata & DNS Challenge */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* SP Details */}
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Layers className="h-4 w-4 text-indigo-400" />
            <span>Klyro Service Provider (SP) Credentials</span>
          </div>
          <p className="text-xs text-slate-400">
            Provide these endpoints in your IdP application settings (Okta, Azure AD, Google Workspace).
          </p>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-400">SP Entity ID / Audience URI</label>
              <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-300">
                <span className="flex-1 truncate">{spEntityId}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(spEntityId, 'entityId')}
                  className="text-slate-400 hover:text-white"
                  title="Copy"
                >
                  {copiedKey === 'entityId' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400">Assertion Consumer Service (ACS) URL</label>
              <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-300">
                <span className="flex-1 truncate">{spAcsUrl}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(spAcsUrl, 'acsUrl')}
                  className="text-slate-400 hover:text-white"
                  title="Copy"
                >
                  {copiedKey === 'acsUrl' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <a
                href="/api/auth/sso/metadata"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300"
              >
                <FileCode className="h-3.5 w-3.5" />
                <span>View SP Metadata XML</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Domain Verification */}
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Globe className="h-4 w-4 text-blue-400" />
              <span>Domain Verification & Capture</span>
            </div>
            {config?.domainVerified ? (
              <span className="flex items-center gap-1 text-xs text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> Verified
              </span>
            ) : (
              <span className="text-xs text-amber-400">Verification Pending</span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Prove ownership of your email domain by adding a DNS TXT record. Required before enabling enforced SSO.
          </p>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-400">TXT Host / Name</label>
              <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-300">
                <span className="flex-1 truncate">{dnsRecordName}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(dnsRecordName, 'dnsName')}
                  className="text-slate-400 hover:text-white"
                >
                  {copiedKey === 'dnsName' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400">TXT Value</label>
              <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-300">
                <span className="flex-1 truncate">{dnsRecordValue}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(dnsRecordValue, 'dnsVal')}
                  className="text-slate-400 hover:text-white"
                >
                  {copiedKey === 'dnsVal' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleVerifyDomain}
                disabled={isVerifyingDomain || !domain}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {isVerifyingDomain ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    <span>Checking DNS...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Check DNS Record</span>
                  </>
                )}
              </button>

              {config?.verifiedAt && (
                <span className="text-[11px] text-slate-500">
                  Verified: {new Date(config.verifiedAt).toLocaleDateString()}
                </span>
              )}
            </div>

            {verifyMessage && (
              <p
                className={`text-xs ${
                  verifyMessage.success ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {verifyMessage.text}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Main Configuration Form */}
      <form onSubmit={handleSave} className="space-y-6 rounded-xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="flex items-center gap-2 text-base font-semibold text-white">
          <Key className="h-4 w-4 text-indigo-400" />
          <span>Identity Provider (IdP) Configuration</span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Primary Domain */}
          <div>
            <label className="text-xs font-medium text-slate-300">Corporate Domain *</label>
            <input
              type="text"
              required
              placeholder="acme.com"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">Primary domain matching employee corporate email addresses.</p>
          </div>

          {/* IdP Provider */}
          <div>
            <label className="text-xs font-medium text-slate-300">Identity Provider Type *</label>
            <select
              value={idpType}
              onChange={(e) => setIdpType(e.target.value as IdpProviderType)}
              className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="okta">Okta</option>
              <option value="azure_ad">Microsoft Entra ID (Azure AD)</option>
              <option value="google_workspace">Google Workspace</option>
              <option value="generic_saml">Generic SAML 2.0</option>
              <option value="oidc">OpenID Connect (OIDC)</option>
            </select>
          </div>

          {/* SSO Entry Point */}
          <div>
            <label className="text-xs font-medium text-slate-300">Single Sign-On URL / Entry Point *</label>
            <input
              type="url"
              required
              placeholder="https://idp.example.com/sso/saml"
              value={entryPoint}
              onChange={(e) => setEntryPoint(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none font-mono"
            />
          </div>

          {/* IdP Issuer */}
          <div>
            <label className="text-xs font-medium text-slate-300">IdP Entity ID / Issuer *</label>
            <input
              type="text"
              required
              placeholder="http://www.okta.com/exk123456"
              value={issuer}
              onChange={(e) => setIssuer(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none font-mono"
            />
          </div>
        </div>

        {/* X.509 Certificate */}
        <div>
          <label className="text-xs font-medium text-slate-300">
            X.509 Certificate (PEM format) *
          </label>
          <textarea
            rows={4}
            placeholder="-----BEGIN CERTIFICATE-----&#10;MIID...&#10;-----END CERTIFICATE-----"
            value={cert}
            onChange={(e) => setCert(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Used to cryptographically verify incoming assertions and prevent assertion forgery.
          </p>
        </div>

        {/* Additional Domains */}
        <div>
          <label className="text-xs font-medium text-slate-300">
            Additional Email Domains (Optional)
          </label>
          <input
            type="text"
            placeholder="acme.co.uk, acme.global"
            value={allowedEmailDomains}
            onChange={(e) => setAllowedEmailDomains(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-500">Comma-separated list of secondary domains for multi-subsidiary corporations.</p>
        </div>

        {/* Security Controls & Toggles */}
        <div className="space-y-4 border-t border-slate-800 pt-5">
          <h3 className="text-sm font-semibold text-white">Security & Provisioning Policies</h3>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 hover:bg-slate-950 cursor-pointer">
              <input
                type="checkbox"
                checked={enforceSso}
                onChange={(e) => setEnforceSso(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                  <Lock className="h-3.5 w-3.5 text-indigo-400" />
                  <span>Enforce SSO for Domain</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Blocks email/password and social login for corporate domain users.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 hover:bg-slate-950 cursor-pointer">
              <input
                type="checkbox"
                checked={jitProvisioning}
                onChange={(e) => setJitProvisioning(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Just-in-Time (JIT) Provisioning</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Automatically create accounts when authorized employees sign in via IdP.
                </p>
              </div>
            </label>

            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
              <label className="text-xs font-medium text-slate-300">Default Provisioned Role</label>
              <select
                value={defaultRole}
                onChange={(e) => setDefaultRole(e.target.value as 'member' | 'guest')}
                className="mt-1.5 w-full rounded border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
              >
                <option value="member">Organization Member (Standard)</option>
                <option value="guest">Organization Guest (Restricted)</option>
              </select>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
              <label className="text-xs font-medium text-slate-300">Configuration Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'inactive' | 'testing')}
                className="mt-1.5 w-full rounded border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
              >
                <option value="testing">Testing (Allows optional testing assertions)</option>
                <option value="active">Active (Production enforced)</option>
                <option value="inactive">Inactive (Disabled)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex items-center justify-between border-t border-slate-800 pt-5">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Info className="h-3.5 w-3.5" />
            <span>Changes take effect across your organization immediately.</span>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-indigo-500 disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                <span>Save SSO Settings</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
