'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Edit2,
  Check,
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
  SlidersHorizontal,
  Layers,
  Sparkles,
  AlertCircle,
  HelpCircle,
  Loader2,
  ChevronDown,
} from 'lucide-react';
import type {
  CustomFieldDefinition,
  CustomFieldType,
  CustomFieldSelectOption,
} from '@klyro/types';

interface CustomFieldsManagerModalProps {
  open: boolean;
  workspaceId: string;
  projectId?: string;
  projectName?: string;
  onClose: () => void;
  onFieldsChanged?: () => void;
}

const FIELD_TYPE_OPTIONS: Array<{
  type: CustomFieldType;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}> = [
  { type: 'text', label: 'Short Text', description: 'Single line text notes or codes', icon: Type, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40' },
  { type: 'number', label: 'Number', description: 'Quantities, currencies, or percentages', icon: Hash, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' },
  { type: 'select', label: 'Single Select', description: 'Dropdown with one choice from colored options', icon: ListFilter, color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/40' },
  { type: 'multi_select', label: 'Multi-Select', description: 'Multiple tags from colored options', icon: Tag, color: 'text-pink-600 bg-pink-50 dark:bg-pink-950/40' },
  { type: 'date', label: 'Date', description: 'Calendar date or deadline timestamp', icon: Calendar, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40' },
  { type: 'checkbox', label: 'Checkbox', description: 'Boolean true/false toggle', icon: CheckSquare, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40' },
  { type: 'user', label: 'Member', description: 'Assignee, reviewer or team member', icon: User, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/40' },
  { type: 'url', label: 'Web URL', description: 'Clickable web link or asset destination', icon: Link2, color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/40' },
  { type: 'rating', label: 'Star Rating', description: 'Priority or satisfaction score (1-5)', icon: Star, color: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-950/40' },
  { type: 'formula', label: 'Formula (fx)', description: 'Computed dynamically from fields and math functions', icon: Calculator, color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/40' },
  { type: 'rollup', label: 'Rollup (∑)', description: 'Aggregates subtasks values (Sum, Avg, Min, Max, Count)', icon: Sigma, color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/40' },
];

const PRESET_COLORS = ['blue', 'green', 'amber', 'red', 'purple', 'pink', 'indigo', 'teal'];

export function CustomFieldsManagerModal({
  open,
  workspaceId,
  projectId,
  projectName,
  onClose,
  onFieldsChanged,
}: CustomFieldsManagerModalProps) {
  const [fields, setFields] = useState<CustomFieldDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form View state
  const [isCreating, setIsCreating] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);

  // Form inputs
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<CustomFieldType>('text');
  const [isProjectScoped, setIsProjectScoped] = useState(Boolean(projectId));
  const [required, setRequired] = useState(false);

  // Type-specific configs
  const [unit, setUnit] = useState('');
  const [precision, setPrecision] = useState(2);
  const [options, setOptions] = useState<CustomFieldSelectOption[]>([
    { id: 'opt_1', label: 'Option 1', color: 'blue' },
    { id: 'opt_2', label: 'Option 2', color: 'green' },
  ]);
  const [maxRating, setMaxRating] = useState(5);
  const [formula, setFormula] = useState('{estimateHours} * 100');
  const [rollupRelation, setRollupRelation] = useState<'subtasks'>('subtasks');
  const [rollupTargetKey, setRollupTargetKey] = useState('storyPoints');
  const [rollupAggregation, setRollupAggregation] = useState<'sum' | 'avg' | 'min' | 'max' | 'count'>('sum');

  useEffect(() => {
    if (open) {
      loadFields();
    }
  }, [open, workspaceId, projectId]);

  const loadFields = async () => {
    try {
      setLoading(true);
      setError(null);
      const url = projectId
        ? `/api/v1/workspaces/${workspaceId}/custom-fields?projectId=${projectId}`
        : `/api/v1/workspaces/${workspaceId}/custom-fields`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setFields(json.data || []);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load custom fields');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setIsCreating(false);
    setEditingFieldId(null);
    setName('');
    setKey('');
    setDescription('');
    setType('text');
    setIsProjectScoped(Boolean(projectId));
    setRequired(false);
    setUnit('');
    setPrecision(2);
    setOptions([
      { id: 'opt_1', label: 'Option 1', color: 'blue' },
      { id: 'opt_2', label: 'Option 2', color: 'green' },
    ]);
    setMaxRating(5);
    setFormula('{estimateHours} * 100');
    setRollupRelation('subtasks');
    setRollupTargetKey('storyPoints');
    setRollupAggregation('sum');
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!editingFieldId) {
      // Auto-generate key
      const generated = val
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/[\s_-]+/g, '_')
        .slice(0, 30);
      setKey(generated);
    }
  };

  const handleStartEdit = (f: CustomFieldDefinition) => {
    setEditingFieldId(f.id);
    setIsCreating(true);
    setName(f.name);
    setKey(f.key);
    setDescription(f.description || '');
    setType(f.type);
    setIsProjectScoped(Boolean(f.projectId));
    setRequired(f.required ?? false);

    // Configs
    setUnit(f.config?.unit || '');
    setPrecision(f.config?.precision ?? 2);
    setOptions(f.config?.options && f.config.options.length ? f.config.options : [
      { id: 'opt_1', label: 'Option 1', color: 'blue' },
    ]);
    setMaxRating(f.config?.maxRating ?? 5);
    setFormula(f.config?.formula || '{estimateHours} * 100');
    setRollupRelation(f.config?.rollupRelation || 'subtasks');
    setRollupTargetKey(f.config?.rollupTargetKey || 'storyPoints');
    setRollupAggregation(f.config?.rollupAggregation || 'sum');
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this custom field? Existing values will be retained but hidden.')) {
      return;
    }
    try {
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/custom-fields/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setFields((prev) => prev.filter((f) => f.id !== id));
        onFieldsChanged?.();
      }
    } catch (err: any) {
      alert(err.message || 'Failed to delete custom field');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setSubmitting(true);
      setError(null);

      const config: any = {};
      if (type === 'number') {
        if (unit.trim()) config.unit = unit.trim();
        config.precision = precision;
      } else if (type === 'select' || type === 'multi_select') {
        config.options = options.filter((o) => o.label.trim().length > 0);
      } else if (type === 'rating') {
        config.maxRating = maxRating;
      } else if (type === 'formula') {
        config.formula = formula.trim();
      } else if (type === 'rollup') {
        config.rollupRelation = rollupRelation;
        config.rollupTargetKey = rollupTargetKey.trim();
        config.rollupAggregation = rollupAggregation;
      }

      if (editingFieldId) {
        // PATCH
        const res = await fetch(`/api/v1/workspaces/${workspaceId}/custom-fields/${editingFieldId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim(),
            config,
            required,
          }),
        });
        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || 'Failed to update field');
        }
      } else {
        // POST
        const res = await fetch(`/api/v1/workspaces/${workspaceId}/custom-fields`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: isProjectScoped && projectId ? projectId : null,
            name: name.trim(),
            key: key.trim() || undefined,
            description: description.trim(),
            type,
            config,
            required,
          }),
        });
        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || 'Failed to create field');
        }
      }

      await loadFields();
      resetForm();
      onFieldsChanged?.();
    } catch (err: any) {
      setError(err.message || 'Failed to save custom field');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <span>Custom Fields</span>
                {projectName && (
                  <span className="text-xs font-semibold text-slate-500 bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded-md">
                    {projectName}
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Configure typed properties, custom dropdowns, mathematical formulas, and subtask rollups.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-lg transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl text-rose-700 dark:text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!isCreating ? (
            /* Field List View */
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                    Defined Fields ({fields.length})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Fields active across tasks in this project and workspace.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreating(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-primary text-white text-xs font-semibold rounded-xl hover:bg-primary-hover shadow-sm transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Field</span>
                </button>
              </div>

              {loading ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  <span className="text-xs">Loading custom fields…</span>
                </div>
              ) : fields.length === 0 ? (
                <div className="p-8 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-center space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-400 mx-auto flex items-center justify-center">
                    <SlidersHorizontal className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 dark:text-zinc-200">No custom fields yet</h4>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto mt-0.5">
                      Add dropdowns, numbers, currencies, computed formulas, or subtask rollups to customize task workflows.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCreating(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-semibold rounded-lg transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create your first field</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-zinc-800 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden bg-white dark:bg-zinc-900 shadow-sm">
                  {fields.map((f) => {
                    const typeMeta = FIELD_TYPE_OPTIONS.find((t) => t.type === f.type);
                    const IconComponent = typeMeta?.icon || Type;

                    return (
                      <div
                        key={f.id}
                        className="p-3.5 flex items-center justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition gap-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              typeMeta?.color || 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            <IconComponent className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-800 dark:text-zinc-100 truncate">
                                {f.name}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded">
                                {`{${f.key}}`}
                              </span>
                              {f.required && (
                                <span className="text-[9px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 px-1.5 rounded-full">
                                  Required
                                </span>
                              )}
                              {f.projectId ? (
                                <span className="text-[9px] font-semibold text-slate-500 bg-slate-100 dark:bg-zinc-800 px-1.5 rounded">
                                  Project
                                </span>
                              ) : (
                                <span className="text-[9px] font-semibold text-blue-600 bg-blue-50 dark:bg-blue-950/40 px-1.5 rounded">
                                  Workspace
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {f.type === 'formula' && (
                                <span className="font-mono text-purple-600 dark:text-purple-400">
                                  fx: {f.config?.formula || 'empty'}
                                </span>
                              )}
                              {f.type === 'rollup' && (
                                <span className="font-mono text-teal-600 dark:text-teal-400">
                                  ∑ {f.config?.rollupAggregation?.toUpperCase()}(subtasks.{f.config?.rollupTargetKey})
                                </span>
                              )}
                              {(f.type === 'select' || f.type === 'multi_select') && (
                                <span>
                                  {(f.config?.options || []).length} options (
                                  {(f.config?.options || []).map((o: any) => o.label).slice(0, 3).join(', ')}
                                  {(f.config?.options || []).length > 3 ? '…' : ''})
                                </span>
                              )}
                              {f.type === 'number' && (
                                <span>
                                  Number {f.config?.unit ? `(${f.config.unit})` : ''} · {f.config?.precision ?? 2} decimals
                                </span>
                              )}
                              {!['formula', 'rollup', 'select', 'multi_select', 'number'].includes(f.type) && (
                                <span>{f.description || typeMeta?.label}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(f)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-lg transition"
                            title="Edit field"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(f.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                            title="Delete field"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Create / Edit Form View */
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
                <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-100">
                  {editingFieldId ? 'Edit Custom Field' : 'New Custom Field'}
                </h3>
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
                >
                  Cancel
                </button>
              </div>

              {/* Type Selection Grid (only when creating) */}
              {!editingFieldId && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-2">
                    Select Field Type
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {FIELD_TYPE_OPTIONS.map((opt) => {
                      const isSelected = type === opt.type;
                      const IconComp = opt.icon;
                      return (
                        <button
                          key={opt.type}
                          type="button"
                          onClick={() => setType(opt.type)}
                          className={`p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition ${
                            isSelected
                              ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm'
                              : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900'
                          }`}
                        >
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${opt.color}`}
                          >
                            <IconComp className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <span
                              className={`block text-xs font-bold truncate ${
                                isSelected ? 'text-primary' : 'text-slate-800 dark:text-zinc-200'
                              }`}
                            >
                              {opt.label}
                            </span>
                            <span className="block text-[10px] text-slate-400 line-clamp-1">
                              {opt.description}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Basic Meta */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Field Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. Cost Estimate, Customer Tier"
                    className="w-full text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Variable Key
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">
                      &#123;
                    </span>
                    <input
                      type="text"
                      disabled={Boolean(editingFieldId)}
                      value={key}
                      onChange={(e) => setKey(e.target.value)}
                      placeholder="field_key"
                      className="w-full text-xs font-mono bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-6 py-2 text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-primary disabled:opacity-60"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">
                      &#125;
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Help text shown when users edit this field"
                  className="w-full text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-primary"
                />
              </div>

              {/* Type-Specific Configuration */}
              {type === 'number' && (
                <div className="p-4 bg-slate-50 dark:bg-zinc-800/50 rounded-xl border border-slate-200 dark:border-zinc-800 space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 dark:text-zinc-200">Number Formatting</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                        Unit / Currency Symbol
                      </label>
                      <input
                        type="text"
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                        placeholder="e.g. $, €, %, hrs, pts"
                        className="w-full text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-3 py-1.5 text-slate-800 dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                        Decimal Precision
                      </label>
                      <select
                        value={precision}
                        onChange={(e) => setPrecision(Number(e.target.value))}
                        className="w-full text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-3 py-1.5 text-slate-800 dark:text-zinc-100 cursor-pointer"
                      >
                        <option value={0}>0 (Integer)</option>
                        <option value={1}>1 decimal (0.0)</option>
                        <option value={2}>2 decimals (0.00)</option>
                        <option value={3}>3 decimals (0.000)</option>
                        <option value={4}>4 decimals (0.0000)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {(type === 'select' || type === 'multi_select') && (
                <div className="p-4 bg-slate-50 dark:bg-zinc-800/50 rounded-xl border border-slate-200 dark:border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-800 dark:text-zinc-200">Dropdown Choices</h4>
                    <button
                      type="button"
                      onClick={() =>
                        setOptions((prev) => [
                          ...prev,
                          {
                            id: `opt_${Date.now()}`,
                            label: `Option ${prev.length + 1}`,
                            color: PRESET_COLORS[prev.length % PRESET_COLORS.length],
                          },
                        ])
                      }
                      className="text-xs text-primary hover:underline font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Option</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {options.map((opt, idx) => (
                      <div key={opt.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={opt.label}
                          onChange={(e) => {
                            const val = e.target.value;
                            setOptions((prev) =>
                              prev.map((o, i) => (i === idx ? { ...o, label: val } : o))
                            );
                          }}
                          placeholder="Option label"
                          className="flex-1 text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-3 py-1.5 text-slate-800 dark:text-zinc-100"
                        />
                        <div className="flex items-center gap-1">
                          {PRESET_COLORS.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() =>
                                setOptions((prev) =>
                                  prev.map((o, i) => (i === idx ? { ...o, color: c } : o))
                                )
                              }
                              className={`w-4 h-4 rounded-full transition ${
                                c === 'blue'
                                  ? 'bg-blue-500'
                                  : c === 'green'
                                  ? 'bg-emerald-500'
                                  : c === 'amber'
                                  ? 'bg-amber-500'
                                  : c === 'red'
                                  ? 'bg-rose-500'
                                  : c === 'purple'
                                  ? 'bg-purple-500'
                                  : c === 'pink'
                                  ? 'bg-pink-500'
                                  : c === 'indigo'
                                  ? 'bg-indigo-500'
                                  : 'bg-teal-500'
                              } ${opt.color === c ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white scale-110' : 'opacity-70'}`}
                            />
                          ))}
                        </div>
                        {options.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {type === 'formula' && (
                <div className="p-4 bg-purple-50/50 dark:bg-purple-950/20 rounded-xl border border-purple-200 dark:border-purple-900/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                      <Calculator className="w-4 h-4 text-purple-600" />
                      <span>Formula Expression</span>
                    </h4>
                    <span className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold">
                      Auto-computed on task update
                    </span>
                  </div>

                  <textarea
                    rows={2}
                    value={formula}
                    onChange={(e) => setFormula(e.target.value)}
                    placeholder="e.g. {estimateHours} * 150 or IF({spentSeconds} > 3600, 1, 0)"
                    className="w-full text-xs font-mono bg-white dark:bg-zinc-900 border border-purple-200 dark:border-purple-800 rounded-lg p-2.5 text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-purple-500 resize-none"
                  />

                  {/* Field Pills Helper */}
                  <div>
                    <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Insert Field Variable:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {['estimateHours', 'spentSeconds', 'storyPoints', ...fields.filter((x) => x.type === 'number').map((x) => x.key)].map((fKey) => (
                        <button
                          key={fKey}
                          type="button"
                          onClick={() => setFormula((prev) => `${prev} {${fKey}}`)}
                          className="px-2 py-0.5 bg-white dark:bg-zinc-800 border border-purple-200 dark:border-purple-800 hover:border-purple-400 rounded text-[11px] font-mono text-purple-700 dark:text-purple-300 transition"
                        >
                          &#123;{fKey}&#125;
                        </button>
                      ))}
                      {['+', '-', '*', '/', 'ROUND(', 'IF('].map((op) => (
                        <button
                          key={op}
                          type="button"
                          onClick={() => setFormula((prev) => `${prev} ${op}`)}
                          className="px-2 py-0.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 rounded text-[11px] font-mono text-slate-700 dark:text-zinc-300 transition"
                        >
                          {op}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {type === 'rollup' && (
                <div className="p-4 bg-teal-50/50 dark:bg-teal-950/20 rounded-xl border border-teal-200 dark:border-teal-900/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
                      <Sigma className="w-4 h-4 text-teal-600" />
                      <span>Subtask Rollup Configuration</span>
                    </h4>
                    <span className="text-[10px] text-teal-600 dark:text-teal-400 font-semibold">
                      Aggregates child tasks
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                        Target Subtask Property
                      </label>
                      <select
                        value={rollupTargetKey}
                        onChange={(e) => setRollupTargetKey(e.target.value)}
                        className="w-full text-xs bg-white dark:bg-zinc-900 border border-teal-200 dark:border-teal-800 rounded-lg px-3 py-1.5 text-slate-800 dark:text-zinc-100 cursor-pointer"
                      >
                        <option value="storyPoints">Story Points</option>
                        <option value="estimateHours">Estimate Hours</option>
                        <option value="spentSeconds">Spent Seconds</option>
                        {fields
                          .filter((x) => x.type === 'number')
                          .map((x) => (
                            <option key={x.key} value={x.key}>
                              {x.name} ({`{${x.key}}`})
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                        Aggregation Function
                      </label>
                      <select
                        value={rollupAggregation}
                        onChange={(e) => setRollupAggregation(e.target.value as any)}
                        className="w-full text-xs bg-white dark:bg-zinc-900 border border-teal-200 dark:border-teal-800 rounded-lg px-3 py-1.5 text-slate-800 dark:text-zinc-100 cursor-pointer"
                      >
                        <option value="sum">SUM (Total sum of values)</option>
                        <option value="avg">AVG (Average value)</option>
                        <option value="min">MIN (Minimum value)</option>
                        <option value="max">MAX (Maximum value)</option>
                        <option value="count">COUNT (Count of subtasks)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Scope & Required Toggles */}
              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={required}
                    onChange={(e) => setRequired(e.target.checked)}
                    className="w-4 h-4 rounded text-primary border-slate-300 focus:ring-primary"
                  />
                  <span>Required field for tasks</span>
                </label>

                {projectId && (
                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      disabled={Boolean(editingFieldId)}
                      checked={isProjectScoped}
                      onChange={(e) => setIsProjectScoped(e.target.checked)}
                      className="w-4 h-4 rounded text-primary border-slate-300 focus:ring-primary"
                    />
                    <span>Project-only field (uncheck for workspace-global)</span>
                  </label>
                )}
              </div>

              {/* Footer buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !name.trim()}
                  className="px-5 py-2 bg-primary hover:bg-primary-hover disabled:opacity-60 text-white text-xs font-bold rounded-xl shadow-sm transition flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingFieldId ? 'Save Changes' : 'Create Field'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
