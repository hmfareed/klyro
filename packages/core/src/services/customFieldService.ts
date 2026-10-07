import mongoose from 'mongoose';
import {
  connectDB,
  CustomFieldDefinition,
  ICustomFieldDefinitionDocument,
  Task,
  ITaskDocument,
} from '@klyro/db';
import type {
  CustomFieldDefinition as ICustomFieldDefinition,
  CreateCustomFieldDefinitionInput,
  UpdateCustomFieldDefinitionInput,
} from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function slugifyKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '_')
    .slice(0, 50) || 'field';
}

// ============================================================================
// Safe Formula Parser & Evaluator
// ============================================================================

/**
 * Safely evaluates a mathematical and logical expression with field variables.
 * Supported syntax:
 * - Field references: {fieldKey} e.g. {estimateHours}, {storyPoints}, {cost_rate}
 * - Operators: +, -, *, /, %, ^, >, <, >=, <=, ==, !=, &&, ||
 * - Functions: IF(cond, trueVal, falseVal), ROUND(val, decimals), FLOOR(val), CEIL(val), ABS(val), MIN(a, b), MAX(a, b), CONCAT(a, b)
 */
export function evaluateFormula(
  expression: string,
  context: Record<string, any>
): number | string | boolean | null {
  if (!expression || typeof expression !== 'string') return null;

  try {
    // 1. Substitute variables formatted as {key}
    let substituted = expression.replace(/\{([a-zA-Z0-9_-]+)\}/g, (_, key) => {
      const val = context[key];
      if (val === undefined || val === null) {
        return '0';
      }
      if (typeof val === 'number') {
        return Number.isFinite(val) ? String(val) : '0';
      }
      if (typeof val === 'boolean') {
        return val ? '1' : '0';
      }
      // String or date
      return JSON.stringify(String(val));
    });

    // 2. Tokenize and evaluate safely with recursive descent
    return evaluateTokens(tokenize(substituted));
  } catch (err) {
    return null;
  }
}

type TokenType = 'NUMBER' | 'STRING' | 'IDENTIFIER' | 'OPERATOR' | 'LPAREN' | 'RPAREN' | 'COMMA';

interface Token {
  type: TokenType;
  value: string;
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: '(' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ')' });
      i++;
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: 'COMMA', value: ',' });
      i++;
      continue;
    }

    // String literal
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let str = '';
      i++;
      while (i < input.length && input[i] !== quote) {
        if (input[i] === '\\' && i + 1 < input.length) {
          str += input[i + 1];
          i += 2;
        } else {
          str += input[i];
          i++;
        }
      }
      i++; // skip closing quote
      tokens.push({ type: 'STRING', value: str });
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(input[i + 1] || ''))) {
      let numStr = '';
      while (i < input.length && /[0-9.]/.test(input[i])) {
        numStr += input[i];
        i++;
      }
      tokens.push({ type: 'NUMBER', value: numStr });
      continue;
    }

    // Operators: comparison & logical
    const twoChars = input.slice(i, i + 2);
    if (['==', '!=', '>=', '<=', '&&', '||'].includes(twoChars)) {
      tokens.push({ type: 'OPERATOR', value: twoChars });
      i += 2;
      continue;
    }

    if (['+', '-', '*', '/', '%', '^', '>', '<', '!'].includes(ch)) {
      tokens.push({ type: 'OPERATOR', value: ch });
      i++;
      continue;
    }

    // Identifier / Function name
    if (/[a-zA-Z_]/.test(ch)) {
      let idStr = '';
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
        idStr += input[i];
        i++;
      }
      tokens.push({ type: 'IDENTIFIER', value: idStr });
      continue;
    }

    // Unknown character, skip
    i++;
  }

  return tokens;
}

function evaluateTokens(tokens: Token[]): any {
  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(expected?: string): Token {
    const t = tokens[pos];
    if (!t) throw new Error('Unexpected end of formula');
    if (expected && t.value !== expected) {
      throw new Error(`Expected ${expected} but found ${t.value}`);
    }
    pos++;
    return t;
  }

  // Expression grammar:
  // parseLogicalOr -> parseLogicalAnd -> parseComparison -> parseAddSub -> parseMulDiv -> parseUnary -> parsePrimary

  function parseExpression(): any {
    return parseLogicalOr();
  }

  function parseLogicalOr(): any {
    let left = parseLogicalAnd();
    while (peek()?.value === '||') {
      consume('||');
      const right = parseLogicalAnd();
      left = Boolean(left) || Boolean(right);
    }
    return left;
  }

  function parseLogicalAnd(): any {
    let left = parseComparison();
    while (peek()?.value === '&&') {
      consume('&&');
      const right = parseComparison();
      left = Boolean(left) && Boolean(right);
    }
    return left;
  }

  function parseComparison(): any {
    let left = parseAddSub();
    while (['==', '!=', '>', '<', '>=', '<='].includes(peek()?.value || '')) {
      const op = consume().value;
      const right = parseAddSub();
      switch (op) {
        case '==':
          left = left === right;
          break;
        case '!=':
          left = left !== right;
          break;
        case '>':
          left = Number(left) > Number(right);
          break;
        case '<':
          left = Number(left) < Number(right);
          break;
        case '>=':
          left = Number(left) >= Number(right);
          break;
        case '<=':
          left = Number(left) <= Number(right);
          break;
      }
    }
    return left;
  }

  function parseAddSub(): any {
    let left = parseMulDiv();
    while (['+', '-'].includes(peek()?.value || '')) {
      const op = consume().value;
      const right = parseMulDiv();
      if (op === '+') {
        if (typeof left === 'string' || typeof right === 'string') {
          left = String(left) + String(right);
        } else {
          left = Number(left) + Number(right);
        }
      } else {
        left = Number(left) - Number(right);
      }
    }
    return left;
  }

  function parseMulDiv(): any {
    let left = parseUnary();
    while (['*', '/', '%'].includes(peek()?.value || '')) {
      const op = consume().value;
      const right = parseUnary();
      if (op === '*') left = Number(left) * Number(right);
      else if (op === '/') left = Number(right) === 0 ? 0 : Number(left) / Number(right);
      else if (op === '%') left = Number(left) % Number(right);
    }
    return left;
  }

  function parseUnary(): any {
    if (peek()?.value === '-') {
      consume('-');
      return -Number(parseUnary());
    }
    if (peek()?.value === '!') {
      consume('!');
      return !Boolean(parseUnary());
    }
    return parsePrimary();
  }

  function parsePrimary(): any {
    const t = peek();
    if (!t) throw new Error('Unexpected end of formula expression');

    if (t.type === 'NUMBER') {
      consume();
      return Number(t.value);
    }

    if (t.type === 'STRING') {
      consume();
      return t.value;
    }

    if (t.type === 'LPAREN') {
      consume('(');
      const val = parseExpression();
      consume(')');
      return val;
    }

    if (t.type === 'IDENTIFIER') {
      const fnName = consume().value.toUpperCase();
      if (peek()?.type === 'LPAREN') {
        consume('(');
        const args: any[] = [];
        if (peek()?.value !== ')') {
          args.push(parseExpression());
          while (peek()?.value === ',') {
            consume(',');
            args.push(parseExpression());
          }
        }
        consume(')');

        switch (fnName) {
          case 'IF':
            return args[0] ? args[1] : (args[2] ?? null);
          case 'ROUND':
            const decimals = args[1] ?? 0;
            const factor = Math.pow(10, decimals);
            return Math.round(Number(args[0]) * factor) / factor;
          case 'FLOOR':
            return Math.floor(Number(args[0]));
          case 'CEIL':
            return Math.ceil(Number(args[0]));
          case 'ABS':
            return Math.abs(Number(args[0]));
          case 'MIN':
            return Math.min(...args.map(Number));
          case 'MAX':
            return Math.max(...args.map(Number));
          case 'CONCAT':
            return args.map((a) => String(a ?? '')).join('');
          default:
            return 0;
        }
      }
      return 0;
    }

    throw new Error(`Unexpected token: ${t.value}`);
  }

  const result = parseExpression();
  if (typeof result === 'number' && Number.isFinite(result)) {
    // Round floating point noise e.g. 0.30000000000000004
    return Math.round(result * 1000000) / 1000000;
  }
  return result;
}

// ============================================================================
// Rollup Evaluator
// ============================================================================

export function evaluateRollup(
  subtasks: any[],
  targetKey: string | undefined,
  aggregation: 'sum' | 'avg' | 'min' | 'max' | 'count' = 'sum'
): number {
  if (!subtasks || subtasks.length === 0) return 0;
  if (aggregation === 'count') {
    if (!targetKey) return subtasks.length;
    return subtasks.filter((st) => {
      const v = (st.customFieldValues && st.customFieldValues[targetKey]) ?? (st as any)[targetKey];
      return v !== undefined && v !== null && v !== '';
    }).length;
  }

  if (!targetKey) return 0;

  const numbers: number[] = [];
  for (const st of subtasks) {
    const raw = (st.customFieldValues && st.customFieldValues[targetKey]) ?? (st as any)[targetKey];
    if (raw !== undefined && raw !== null && raw !== '') {
      const n = Number(raw);
      if (Number.isFinite(n)) numbers.push(n);
    }
  }

  if (numbers.length === 0) return 0;

  switch (aggregation) {
    case 'sum':
      return Math.round(numbers.reduce((acc, v) => acc + v, 0) * 100) / 100;
    case 'avg':
      return Math.round((numbers.reduce((acc, v) => acc + v, 0) / numbers.length) * 100) / 100;
    case 'min':
      return Math.min(...numbers);
    case 'max':
      return Math.max(...numbers);
    default:
      return 0;
  }
}

// ============================================================================
// Custom Field Definitions CRUD
// ============================================================================

export async function createCustomFieldDefinition(
  workspaceId: string,
  input: CreateCustomFieldDefinitionInput,
  userId?: string
): Promise<ICustomFieldDefinition> {
  const mongoOk = await isMongoAvailable();
  const key = input.key?.trim() ? slugifyKey(input.key) : slugifyKey(input.name);

  if (mongoOk) {
    await connectDB();
    const doc = await CustomFieldDefinition.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      projectId: input.projectId ? new mongoose.Types.ObjectId(input.projectId) : null,
      name: input.name.trim(),
      key,
      description: input.description?.trim() || '',
      type: input.type,
      config: input.config || {},
      required: input.required ?? false,
      defaultValue: input.defaultValue,
      order: input.order ?? 0,
      createdBy: userId ? new mongoose.Types.ObjectId(userId) : undefined,
    });
    return toJSON(doc);
  }

  const id = `cf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const item = {
    _id: id,
    id,
    workspaceId,
    projectId: input.projectId || null,
    name: input.name.trim(),
    key,
    description: input.description?.trim() || '',
    type: input.type,
    config: input.config || {},
    required: input.required ?? false,
    defaultValue: input.defaultValue,
    order: input.order ?? 0,
    createdBy: userId || null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.customFieldDefinitions.set(id, item);
  return toJSON(item);
}

export async function getCustomFieldDefinitions(
  workspaceId: string,
  projectId?: string | null
): Promise<ICustomFieldDefinition[]> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const filter: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };
    if (projectId) {
      filter.$or = [
        { projectId: new mongoose.Types.ObjectId(projectId) },
        { projectId: null },
      ];
    } else {
      filter.projectId = null;
    }
    const docs = await CustomFieldDefinition.find(filter).sort({ order: 1, createdAt: 1 }).lean();
    return docs.map(toJSON);
  }

  const out: ICustomFieldDefinition[] = [];
  for (const def of devStore.customFieldDefinitions.values()) {
    if (def.workspaceId === workspaceId) {
      if (!projectId && !def.projectId) {
        out.push(toJSON(def));
      } else if (projectId && (!def.projectId || def.projectId === projectId)) {
        out.push(toJSON(def));
      }
    }
  }
  return out.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export async function updateCustomFieldDefinition(
  id: string,
  input: UpdateCustomFieldDefinitionInput
): Promise<ICustomFieldDefinition | null> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const updates: any = {};
    if (input.name) updates.name = input.name.trim();
    if (input.description !== undefined) updates.description = input.description.trim();
    if (input.config !== undefined) updates.config = input.config;
    if (input.required !== undefined) updates.required = input.required;
    if (input.defaultValue !== undefined) updates.defaultValue = input.defaultValue;
    if (input.order !== undefined) updates.order = input.order;

    const doc = await CustomFieldDefinition.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
    return doc ? toJSON(doc) : null;
  }

  const existing = devStore.customFieldDefinitions.get(id);
  if (!existing) return null;

  const updated = {
    ...existing,
    ...(input.name ? { name: input.name.trim() } : {}),
    ...(input.description !== undefined ? { description: input.description.trim() } : {}),
    ...(input.config !== undefined ? { config: input.config } : {}),
    ...(input.required !== undefined ? { required: input.required } : {}),
    ...(input.defaultValue !== undefined ? { defaultValue: input.defaultValue } : {}),
    ...(input.order !== undefined ? { order: input.order } : {}),
    updatedAt: new Date(),
  };
  devStore.customFieldDefinitions.set(id, updated);
  return toJSON(updated);
}

export async function deleteCustomFieldDefinition(id: string): Promise<boolean> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const res = await CustomFieldDefinition.findByIdAndDelete(id);
    return Boolean(res);
  }

  return devStore.customFieldDefinitions.delete(id);
}

// ============================================================================
// Task Custom Field Values & Computed Evaluation
// ============================================================================

export async function getTaskCustomFieldsWithComputed(
  taskId: string
): Promise<{
  fieldDefinitions: ICustomFieldDefinition[];
  values: Record<string, any>;
  computedValues: Record<string, any>;
}> {
  const mongoOk = await isMongoAvailable();
  let task: any = null;
  let subtasks: any[] = [];

  if (mongoOk) {
    await connectDB();
    task = await Task.findById(taskId).lean();
    if (task) {
      subtasks = await Task.find({ parentId: task._id }).lean();
    }
  } else {
    task = devStore.tasks.get(taskId);
    if (!task) {
      for (const [, t] of devStore.tasks.entries()) {
        if (t.id === taskId || t._id === taskId) {
          task = t;
          break;
        }
      }
    }
    if (task) {
      for (const [, t] of devStore.tasks.entries()) {
        if (t.parentId === taskId || toId(t.parentId) === taskId) {
          subtasks.push(t);
        }
      }
    }
  }

  if (!task) {
    return { fieldDefinitions: [], values: {}, computedValues: {} };
  }

  const workspaceId = toId(task.workspaceId);
  const projectId = task.projectId ? toId(task.projectId) : undefined;
  const fieldDefinitions = await getCustomFieldDefinitions(workspaceId, projectId);

  const rawValues: Record<string, any> = { ...(task.customFieldValues || {}) };
  const computedValues: Record<string, any> = {};

  // Build context for formula evaluations
  const formulaContext: Record<string, any> = {
    ...rawValues,
    title: task.title,
    number: task.number,
    status: task.status,
    priority: task.priority,
    estimateHours: task.estimateHours ?? 0,
    spentSeconds: task.spentSeconds ?? 0,
    storyPoints: task.storyPoints ?? 0,
  };

  // Evaluate rollups first so formulas can reference rollups
  for (const def of fieldDefinitions) {
    if (def.type === 'rollup') {
      const targetKey = def.config?.rollupTargetKey;
      const agg = def.config?.rollupAggregation || 'sum';
      const rollupResult = evaluateRollup(subtasks, targetKey, agg);
      computedValues[def.key] = rollupResult;
      formulaContext[def.key] = rollupResult;
    }
  }

  // Evaluate formulas
  for (const def of fieldDefinitions) {
    if (def.type === 'formula') {
      const expression = def.config?.formula || '';
      const result = evaluateFormula(expression, formulaContext);
      computedValues[def.key] = result;
      formulaContext[def.key] = result;
    }
  }

  return {
    fieldDefinitions,
    values: rawValues,
    computedValues,
  };
}

export async function setTaskCustomFieldValues(
  taskId: string,
  newValues: Record<string, any>,
  userId?: string
): Promise<Record<string, any>> {
  const mongoOk = await isMongoAvailable();
  let task: any = null;

  if (mongoOk) {
    await connectDB();
    task = await Task.findById(taskId);
    if (!task) throw new Error('Task not found');

    const merged = {
      ...(task.customFieldValues || {}),
      ...newValues,
    };

    task.customFieldValues = merged;
    await task.save();
    return merged;
  }

  task = devStore.tasks.get(taskId);
  if (!task) {
    for (const [, t] of devStore.tasks.entries()) {
      if (t.id === taskId || t._id === taskId) {
        task = t;
        break;
      }
    }
  }
  if (!task) throw new Error('Task not found');

  const merged = {
    ...(task.customFieldValues || {}),
    ...newValues,
  };
  task.customFieldValues = merged;
  devStore.tasks.set(toId(task.id || task._id), task);
  return merged;
}
