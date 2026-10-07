'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Hash,
  Type,
  ListFilter,
  Tag,
  Calendar,
  CheckSquare,
  User,
  Link2,
  Star,
  Sigma,
  Calculator,
  Plus,
  ExternalLink,
  Loader2,
  Check,
  AlertCircle,
  HelpCircle,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  CustomFieldDefinition,
  CustomFieldSelectOption,
} from '@klyro/types';

interface TaskCustomFieldsSectionProps {
  taskId: string;
  workspaceId: string;
  projectId?: string;
  projectName?: string;
  canEdit?: boolean;
  projectMembers?: any[];
  onOpenManageFields?: () => void;
}

export function TaskCustomFieldsSection({
  taskId,
  workspaceId,
  projectId,
  projectName,
  canEdit = true,
  projectMembers = [],
  onOpenManageFields,
}: TaskCustomFieldsSectionProps) {
  const [definitions, setDefinitions] = useState<CustomFieldDefinition[]>([]);
  const [values, setValues] = useState<Record<string, any>>({});
  const [computedValues, setComputedValues] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Debounce save timer
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/v1/tasks/${taskId}/custom-fields`);
      if (res.ok) {
        const json = await res.json();
        setDefinitions(json.data?.fieldDefinitions || []);
        setValues(json.data?.values || {});
        setComputedValues(json.data?.computedValues || {});
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load task custom fields');
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const scheduleSave = (newVals: Record<string, any>) => {
    if (!canEdit) return;
    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    setSaving(true);
    setSaveSuccess(false);

    debounceTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/tasks/${taskId}/custom-fields`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ values: newVals }),
        });
        if (res.ok) {
          const json = await res.json();
          setValues(json.data?.values || newVals);
          setComputedValues(json.data?.computedValues || {});
          setSaveSuccess(true);
          setTimeout(() => setSaveSuccess(false), 2000);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to save changes');
      } finally {
        setSaving(false);
      }
    }, 400);
  };

  const handleFieldChange = (key: string, val: any) => {
    const next = { ...values, [key]: val };
    setValues(next);
    scheduleSave(next);
  };

  if (loading) {
    return (
      <div className="py-4 flex items-center gap-2 text-xs text-slate-400">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
        <span>Loading custom fields…</span>
      </div>
    );
  }

  if (definitions.length === 0) {
    return (
      <div className="py-2 flex items-center justify-between">
        <div className="text-xs text-slate-400 italic">No custom fields defined for this project.</div>
        {canEdit && onOpenManageFields && (
          <button
            type="button"
            onClick={onOpenManageFields}
            className="text-xs text-primary hover:underline font-semibold flex items-center gap-1"
          >
            <Plus className="w-3 h-3" />
            <span>Add Custom Fields</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h4 className="text-xs font-bold text-slate-700 dark:text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
            <span>Custom Fields</span>
          </h4>
          <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded-full">
            {definitions.length}
          </span>
          {saving && (
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" /> Saving…
            </span>
          )}
          {saveSuccess && (
            <span className="text-[10px] text-emerald-600 flex items-center gap-0.5">
              <Check className="w-3 h-3" /> Saved
            </span>
          )}
        </div>

        {canEdit && onOpenManageFields && (
          <button
            type="button"
            onClick={onOpenManageFields}
            className="text-[11px] text-slate-500 hover:text-primary transition font-semibold flex items-center gap-1"
            title="Configure or create new custom fields"
          >
            <Plus className="w-3 h-3" />
            <span>Manage fields</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Field Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
        {definitions.map((f) => {
          const val = values[f.key];
          const computedVal = computedValues[f.key];

          return (
            <div
              key={f.id}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 space-y-1.5 transition hover:border-slate-300 dark:hover:border-zinc-700"
            >
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-300 truncate flex items-center gap-1">
                  {f.type === 'formula' && <Calculator className="w-3 h-3 text-purple-600" />}
                  {f.type === 'rollup' && <Sigma className="w-3 h-3 text-teal-600" />}
                  {f.type === 'number' && <Hash className="w-3 h-3 text-emerald-600" />}
                  {f.type === 'text' && <Type className="w-3 h-3 text-blue-600" />}
                  {f.type === 'select' && <ListFilter className="w-3 h-3 text-violet-600" />}
                  {f.type === 'multi_select' && <Tag className="w-3 h-3 text-pink-600" />}
                  {f.type === 'date' && <Calendar className="w-3 h-3 text-amber-600" />}
                  {f.type === 'checkbox' && <CheckSquare className="w-3 h-3 text-indigo-600" />}
                  {f.type === 'user' && <User className="w-3 h-3 text-sky-600" />}
                  {f.type === 'url' && <Link2 className="w-3 h-3 text-cyan-600" />}
                  {f.type === 'rating' && <Star className="w-3 h-3 text-yellow-600" />}
                  <span>{f.name}</span>
                  {f.required && <span className="text-rose-500">*</span>}
                </label>

                {f.type === 'formula' && (
                  <span
                    className="text-[10px] font-mono text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 px-1.5 py-0.5 rounded cursor-help"
                    title={`Formula: ${f.config?.formula || 'none'}`}
                  >
                    fx
                  </span>
                )}
                {f.type === 'rollup' && (
                  <span
                    className="text-[10px] font-mono text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 px-1.5 py-0.5 rounded cursor-help"
                    title={`Rollup: ${f.config?.rollupAggregation?.toUpperCase()}(subtasks.${f.config?.rollupTargetKey})`}
                  >
                    ∑
                  </span>
                )}
              </div>

              {/* Render Field Input by Type */}
              {f.type === 'text' && (
                <input
                  type="text"
                  disabled={!canEdit}
                  value={val ?? ''}
                  onChange={(e) => handleFieldChange(f.key, e.target.value)}
                  placeholder={f.description || 'Empty'}
                  className="w-full text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-primary disabled:opacity-60"
                />
              )}

              {f.type === 'number' && (
                <div className="relative flex items-center">
                  {f.config?.unit && (
                    <span className="absolute left-2.5 text-xs text-slate-400 font-semibold pointer-events-none">
                      {f.config.unit}
                    </span>
                  )}
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={val ?? ''}
                    onChange={(e) => handleFieldChange(f.key, e.target.value === '' ? null : Number(e.target.value))}
                    placeholder="0"
                    className={`w-full text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg py-1.5 text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-primary disabled:opacity-60 ${
                      f.config?.unit ? 'pl-7 pr-2.5' : 'px-2.5'
                    }`}
                  />
                </div>
              )}

              {f.type === 'select' && (
                <select
                  disabled={!canEdit}
                  value={val ?? ''}
                  onChange={(e) => handleFieldChange(f.key, e.target.value || null)}
                  className="w-full text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-primary cursor-pointer disabled:opacity-60"
                >
                  <option value="">None</option>
                  {(f.config?.options || []).map((opt: CustomFieldSelectOption) => (
                    <option key={opt.id} value={opt.label}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}

              {f.type === 'multi_select' && (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-1 min-h-[28px] p-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg">
                    {Array.isArray(val) && val.length > 0 ? (
                      val.map((tag: string) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold bg-primary/10 text-primary px-2 py-0.5 rounded-md"
                        >
                          <span>{tag}</span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleFieldChange(f.key, val.filter((t: string) => t !== tag))}
                              className="hover:text-rose-600"
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-400 p-1">No tags selected</span>
                    )}
                  </div>
                  {canEdit && (
                    <div className="flex flex-wrap gap-1">
                      {(f.config?.options || [])
                        .filter((opt: any) => !Array.isArray(val) || !val.includes(opt.label))
                        .map((opt: any) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleFieldChange(f.key, [...(Array.isArray(val) ? val : []), opt.label])}
                            className="text-[10px] text-slate-600 dark:text-zinc-300 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 px-1.5 py-0.5 rounded transition"
                          >
                            + {opt.label}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {f.type === 'date' && (
                <input
                  type="date"
                  disabled={!canEdit}
                  value={val ? String(val).slice(0, 10) : ''}
                  onChange={(e) => handleFieldChange(f.key, e.target.value || null)}
                  className="w-full text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-primary disabled:opacity-60"
                />
              )}

              {f.type === 'checkbox' && (
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => handleFieldChange(f.key, !val)}
                    className={`w-9 h-5 rounded-full transition relative ${
                      val ? 'bg-primary' : 'bg-slate-200 dark:bg-zinc-700'
                    } disabled:opacity-60`}
                  >
                    <span
                      className={`block w-3.5 h-3.5 bg-white rounded-full transition-transform absolute top-0.5 ${
                        val ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                  <span className="text-xs text-slate-700 dark:text-zinc-300 font-semibold select-none">
                    {val ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              )}

              {f.type === 'user' && (
                <select
                  disabled={!canEdit}
                  value={val ?? ''}
                  onChange={(e) => handleFieldChange(f.key, e.target.value || null)}
                  className="w-full text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-primary cursor-pointer disabled:opacity-60"
                >
                  <option value="">Unassigned</option>
                  {projectMembers.map((m: any) => {
                    const u = m.user || m;
                    const id = u.id || u._id;
                    return (
                      <option key={id} value={id}>
                        {u.name || u.username || 'Member'}
                      </option>
                    );
                  })}
                </select>
              )}

              {f.type === 'url' && (
                <div className="relative flex items-center">
                  <input
                    type="url"
                    disabled={!canEdit}
                    value={val ?? ''}
                    onChange={(e) => handleFieldChange(f.key, e.target.value)}
                    placeholder="https://…"
                    className="w-full text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg pl-2.5 pr-8 py-1.5 text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-primary disabled:opacity-60"
                  />
                  {val && (
                    <a
                      href={val.startsWith('http') ? val : `https://${val}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute right-2 text-slate-400 hover:text-primary p-0.5"
                      title="Open link in new tab"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}

              {f.type === 'rating' && (
                <div className="flex items-center gap-1 pt-0.5">
                  {Array.from({ length: f.config?.maxRating ?? 5 }).map((_, i) => {
                    const starVal = i + 1;
                    const isFilled = (Number(val) || 0) >= starVal;
                    return (
                      <button
                        key={i}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleFieldChange(f.key, starVal === val ? 0 : starVal)}
                        className={`p-0.5 rounded transition ${
                          isFilled ? 'text-amber-500' : 'text-slate-300 dark:text-zinc-700'
                        } hover:scale-110 disabled:opacity-60`}
                        title={`Score ${starVal}`}
                      >
                        <Star className="w-4 h-4 fill-current" />
                      </button>
                    );
                  })}
                  <span className="text-[11px] font-mono text-slate-500 ml-1">
                    {val || 0}/{f.config?.maxRating ?? 5}
                  </span>
                </div>
              )}

              {f.type === 'formula' && (
                <div className="flex items-center justify-between p-2 bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/60 dark:border-purple-900/40 rounded-lg">
                  <span className="text-xs font-mono font-bold text-purple-900 dark:text-purple-200">
                    {computedVal !== undefined && computedVal !== null ? String(computedVal) : '—'}
                  </span>
                  <span className="text-[10px] font-mono text-purple-500 dark:text-purple-400" title={f.config?.formula}>
                    {f.config?.formula}
                  </span>
                </div>
              )}

              {f.type === 'rollup' && (
                <div className="flex items-center justify-between p-2 bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-900/40 rounded-lg">
                  <span className="text-xs font-mono font-bold text-teal-900 dark:text-teal-200">
                    {computedVal !== undefined && computedVal !== null ? String(computedVal) : '0'}
                  </span>
                  <span className="text-[10px] font-mono text-teal-600 dark:text-teal-400">
                    {f.config?.rollupAggregation?.toUpperCase()}(subtasks.{f.config?.rollupTargetKey})
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
