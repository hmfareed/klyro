'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Plus,
  Check,
  ChevronDown,
  Loader2,
  User,
  ArrowRight,
  Code2,
  Cpu,
  Palette,
  TestTube,
  Rocket,
  ClipboardList,
} from 'lucide-react';

const LOCAL_STORAGE_ORG_KEY = 'klyro:selectedOrgId';

export function OrganizationSwitcher({
  selectedId,
  onSelect,
  onCreateRequested,
  organizations: propOrganizations,
  reloadTrigger = 0,
  hideCreate = false,
  hideOrganizations = false,
}: {
  selectedId: string | null;
  onSelect: (organizationId: string | null) => void;
  onCreateRequested: () => void;
  organizations?: any[];
  reloadTrigger?: number;
  /** Solo personal accounts see the switcher but never the create entry. */
  hideCreate?: boolean;
  /** Personal accounts never see the organizations section at all. */
  hideOrganizations?: boolean;
}) {
  const [localOrganizations, setLocalOrganizations] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const onSelectRef = React.useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  const organizations = propOrganizations !== undefined ? propOrganizations : localOrganizations;

  // If organizations are not passed from parent, fetch them locally in the background
  useEffect(() => {
    if (propOrganizations !== undefined) return;
    let cancelled = false;
    setLoading(true);
    fetch('/api/v1/organizations')
      .then((res) => (res.ok ? res.json() : { data: [] }))
      .then((json) => {
        if (!cancelled) {
          setLocalOrganizations(json.data || []);
        }
      })
      .catch(() => {
        if (!cancelled) setLocalOrganizations([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [propOrganizations, reloadTrigger]);

  // Restore selection when organizations list becomes available. A ?org=
  // deep link wins over the remembered org (global-shell.md).
  useEffect(() => {
    if (organizations.length === 0) return;
    const urlOrg =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('org') : null;
    if (urlOrg && organizations.some((o: any) => o.id === urlOrg)) {
      onSelectRef.current(urlOrg);
      return;
    }
    const saved = typeof window !== 'undefined' ? localStorage.getItem(LOCAL_STORAGE_ORG_KEY) : null;
    if (saved && organizations.some((o: any) => o.id === saved)) {
      onSelectRef.current(saved);
    } else if (saved === '' || saved === 'personal') {
      onSelectRef.current(null);
    }
  }, [organizations]);

  // Keep selection valid as organizations change
  useEffect(() => {
    if (
      selectedId &&
      selectedId !== '__workspace__' &&
      organizations.length > 0 &&
      !organizations.some((o) => o.id === selectedId)
    ) {
      onSelectRef.current(null);
      if (typeof window !== 'undefined') {
        localStorage.setItem(LOCAL_STORAGE_ORG_KEY, '');
      }
    }
  }, [organizations, selectedId]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      const t = e.target as HTMLElement;
      if (!t.closest?.('[data-org-switcher]')) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const selected = organizations.find((o) => o.id === selectedId) || null;

  const handleSelect = (orgId: string | null) => {
    onSelect(orgId);
    if (orgId) {
      localStorage.setItem(LOCAL_STORAGE_ORG_KEY, orgId);
    } else {
      localStorage.setItem(LOCAL_STORAGE_ORG_KEY, '');
    }
    setOpen(false);
  };

  return (
    <div className="relative" data-org-switcher>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-900 transition text-left"
      >
        <span
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden"
          style={{ backgroundColor: selected ? '#2563EB' : undefined }}
        >
          {selected?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={selected.logoUrl} alt="" className="w-full h-full object-cover" />
          ) : selected ? (
            <span className="text-white text-xs font-bold">
              {(selected.name || 'O').slice(0, 1).toUpperCase()}
            </span>
          ) : (
            <span className="w-full h-full flex items-center justify-center bg-[#F1F5F9] dark:bg-zinc-800 text-slate-500 dark:text-zinc-400">
              <User className="w-4 h-4" />
            </span>
          )}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            {selected ? 'Organization' : 'Context'}
          </span>
          <span className="block text-[13px] font-bold text-slate-800 dark:text-white truncate">
            {selected ? selected.name : 'Personal'}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 dark:text-zinc-400 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-xl shadow-xl py-1 max-h-80 overflow-y-auto">
          {/* Pinned Personal Option at top (Doc 23 §3.1) */}
          <button
            type="button"
            onClick={() => handleSelect(null)}
            className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50 dark:hover:bg-zinc-900 transition text-left"
          >
            <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 flex items-center justify-center flex-shrink-0 text-slate-600 dark:text-zinc-300">
              <User className="w-3.5 h-3.5" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-xs font-semibold text-slate-800 dark:text-white truncate">Personal</span>
              <span className="block text-[10px] text-slate-400 dark:text-zinc-500">Personal spaces</span>
            </span>
            {!selectedId && <Check className="w-3.5 h-3.5 text-[#0C66E4] flex-shrink-0" />}
          </button>

          <div className="my-1 border-t border-[#EDF1F7] dark:border-zinc-800" />

          {/* Organizations List — never rendered for personal accounts */}
          {!hideOrganizations && (
          <>
          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Organizations
          </div>

          {loading && organizations.length === 0 ? (
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-400 dark:text-zinc-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Loading organizations…</span>
            </div>
          ) : organizations.length === 0 ? (
            <p className="px-3 py-2 text-[11px] text-slate-400 dark:text-zinc-500">
              No organizations created yet.
            </p>
          ) : (
            organizations.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => handleSelect(o.id)}
                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50 dark:hover:bg-zinc-900 transition text-left"
              >
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-white text-[10px] font-bold"
                  style={{ backgroundColor: '#2563EB' }}
                >
                  {(o.name || 'O').slice(0, 1).toUpperCase()}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-semibold text-slate-800 dark:text-white truncate">{o.name}</span>
                  <span className="block text-[10px] text-slate-400 dark:text-zinc-500">
                    {o.counters?.members ?? 1} members · {o.counters?.teams ?? 0} teams
                    {o.myRole ? ` · ${o.myRole}` : ''}
                  </span>
                </span>
                {o.id === selectedId && <Check className="w-3.5 h-3.5 text-[#0C66E4] flex-shrink-0" />}
              </button>
            ))
          )}

          <div className="my-1 border-t border-[#EDF1F7] dark:border-zinc-800" />
          </>
          )}

          {/* + Create organization pinned at bottom (hidden for solo personal) */}
          {!hideCreate && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreateRequested();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#0C66E4] dark:text-[#579DFF] hover:bg-slate-50 dark:hover:bg-zinc-900 transition text-left"
            >
              <Plus className="w-3.5 h-3.5" /> Create organization
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const FIRST_TEAM_TEMPLATES = [
  { id: 'frontend', name: 'Frontend', icon: Code2, iconKey: 'code', color: '#2563EB', desc: 'UI, components, client-side applications' },
  { id: 'backend', name: 'Backend', icon: Cpu, iconKey: 'layers', color: '#6366F1', desc: 'APIs, services, databases and infra' },
  { id: 'design', name: 'Design', icon: Palette, iconKey: 'palette', color: '#A855F7', desc: 'Product design, design system, UX research' },
  { id: 'qa', name: 'QA & Testing', icon: TestTube, iconKey: 'target', color: '#10B981', desc: 'Quality assurance, test automation, release audits' },
  { id: 'devops', name: 'DevOps', icon: Rocket, iconKey: 'rocket', color: '#F97316', desc: 'CI/CD, cloud deployments, observability' },
  { id: 'product', name: 'Product', icon: ClipboardList, iconKey: 'compass', color: '#F59E0B', desc: 'Product specs, roadmaps, customer discovery' },
];

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
}

/**
 * Doc 23 §4: 2-step organization creation wizard.
 * Step 1: Details (name, slug, size, industry)
 * Step 2: Quick-create first team from templates (Frontend, Backend, etc.)
 */
export function CreateOrganizationDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated?: (organization: any) => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [size, setSize] = useState('1-10');
  const [industry, setIndustry] = useState('Software & Technology');
  const [description, setDescription] = useState('');

  // Step 2 state: pre-select Frontend and Backend by default
  const [selectedTemplates, setSelectedTemplates] = useState<string[]>(['frontend', 'backend']);
  const [createdOrg, setCreatedOrg] = useState<any | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugManuallyEdited) {
      setSlug(slugify(val));
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    setSaving(true);
    setError('');

    try {
      const res = await fetch('/api/v1/organizations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim() || undefined,
          size,
          industry,
          description: description.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || json.error || 'Could not create organization');
      }

      setCreatedOrg(json.data);
      // Move to Step 2
      setStep(2);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleTemplate = (id: string) => {
    setSelectedTemplates((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleFinish = async () => {
    if (!createdOrg) return;
    setSaving(true);
    setError('');

    try {
      // Create selected teams if any
      if (selectedTemplates.length > 0) {
        for (const tId of selectedTemplates) {
          const tmpl = FIRST_TEAM_TEMPLATES.find((t) => t.id === tId);
          if (!tmpl) continue;
          await fetch(`/api/v1/organizations/${createdOrg.id}/teams`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: tmpl.name,
              description: tmpl.desc,
              color: tmpl.color,
              icon: tmpl.iconKey,
              visibility: 'workspace',
            }),
          });
        }
      }

      onCreated?.(createdOrg);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error configuring initial teams');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white dark:bg-black border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        {step === 1 ? (
          <form onSubmit={handleCreateOrg}>
            <div className="p-6 space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-[#0C66E4]/20 text-primary dark:text-[#579DFF] text-[10px] font-bold">
                    Step 1 of 2
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-500">Organization Details</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Create your organization</h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  An organization is your company workspace where members, teams, and projects collaborate.
                </p>
              </div>

              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
                <span>Organization Name *</span>
                <input
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Acme Corp"
                  maxLength={80}
                  autoFocus
                  required
                  className="w-full border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
                <span>Slug / URL Identifier</span>
                <div className="flex items-center border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 bg-slate-50 dark:bg-zinc-900 focus-within:border-primary focus-within:bg-white dark:focus-within:bg-zinc-900">
                  <span className="text-slate-400 dark:text-zinc-500 text-xs font-normal">klyro.com/o/</span>
                  <input
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.target.value);
                      setSlugManuallyEdited(true);
                    }}
                    placeholder="acme-corp"
                    maxLength={40}
                    className="flex-1 bg-transparent text-xs font-medium text-slate-800 dark:text-white focus:outline-none ml-1"
                  />
                </div>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
                  <span>Company Size</span>
                  <select
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    className="w-full border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary"
                  >
                    <option value="1-10">1-10 employees</option>
                    <option value="11-50">11-50 employees</option>
                    <option value="51-200">51-200 employees</option>
                    <option value="201-500">201-500 employees</option>
                    <option value="500+">500+ employees</option>
                  </select>
                </label>

                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
                  <span>Industry</span>
                  <select
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary"
                  >
                    <option value="Software & Technology">Software & Technology</option>
                    <option value="Product & Design">Product & Design</option>
                    <option value="Finance & FinTech">Finance & FinTech</option>
                    <option value="Healthcare">Healthcare</option>
                    <option value="E-Commerce">E-Commerce</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
              </div>

              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
                <span>Description (optional)</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder="What does your company do?"
                  className="w-full border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary resize-none"
                />
              </label>

              {error && (
                <p className="text-[11px] text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/60 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}
            </div>

            <div className="flex gap-2 px-6 pb-6 border-t border-slate-100 dark:border-zinc-800 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs font-bold text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || name.trim().length < 2}
                className="flex-1 py-2.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Creating…
                  </>
                ) : (
                  <>
                    Continue <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div>
            <div className="p-6 space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                    Step 2 of 2
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-500">Team Setup</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Create your first teams</h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Select which teams to kickstart in <strong>{createdOrg?.name}</strong>. You can customize them or create more anytime.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {FIRST_TEAM_TEMPLATES.map((tmpl) => {
                  const Icon = tmpl.icon;
                  const isSelected = selectedTemplates.includes(tmpl.id);
                  return (
                    <div
                      key={tmpl.id}
                      onClick={() => toggleTemplate(tmpl.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition flex flex-col justify-between ${
                        isSelected
                          ? 'border-primary bg-primary-soft dark:bg-[#0C66E4]/10'
                          : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-white"
                          style={{ backgroundColor: tmpl.color }}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <span
                          className={`w-4 h-4 rounded-md border flex items-center justify-center text-[10px] font-bold transition ${
                            isSelected
                              ? 'bg-primary border-primary text-white'
                              : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs font-bold text-slate-800 dark:text-white">{tmpl.name}</span>
                        <span className="block text-[10px] text-slate-400 dark:text-zinc-500 leading-tight mt-0.5 line-clamp-2">
                          {tmpl.desc}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {error && (
                <p className="text-[11px] text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/60 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}
            </div>

            <div className="flex gap-2 px-6 pb-6 border-t border-slate-100 dark:border-zinc-800 pt-4">
              <button
                type="button"
                onClick={() => {
                  setSelectedTemplates([]);
                  handleFinish();
                }}
                disabled={saving}
                className="py-2.5 px-4 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs font-bold text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900 transition"
              >
                Skip for now
              </button>
              <button
                type="button"
                onClick={handleFinish}
                disabled={saving}
                className="flex-1 py-2.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Setting up…
                  </>
                ) : (
                  `Create ${selectedTemplates.length} Team${selectedTemplates.length === 1 ? '' : 's'} & Finish`
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
