import mongoose from 'mongoose';
import { connectDB, User, UserOnboarding } from '@klyro/db';
import {
  OnboardingIdentitySchema,
  OnboardingSpecializationsSchema,
  OnboardingTechStackSchema,
  OnboardingProfileSchema,
  ONBOARDING_SPECIALIZATIONS,
  ONBOARDING_TECH_PRESETS,
  type OnboardingStep,
} from '@klyro/types';
import { isMongoAvailable, devStore, saveDevStore } from '../devStore';
import { checkUsernameAvailability } from '../userService';
import { sanitizeUser } from '../auth';

export const ONBOARDING_STEP_ORDER: OnboardingStep[] = [
  'identity',
  'specializations',
  'tech-stack',
  'profile',
  'complete',
];

export const STEP_TO_NUMBER: Record<OnboardingStep, number> = {
  identity: 1,
  specializations: 2,
  'tech-stack': 3,
  profile: 4,
  complete: 5,
};

export const NUMBER_TO_STEP: Record<number, OnboardingStep> = {
  1: 'identity',
  2: 'specializations',
  3: 'tech-stack',
  4: 'profile',
  5: 'complete',
};

const ALLOWED_SPECIALIZATIONS = new Set<string>([
  ...(ONBOARDING_SPECIALIZATIONS as readonly string[]),
  // backward-compat with the previous single-page onboarding ids
  'frontend',
  'backend',
  'ai',
  'devops',
  'mobile',
  'system_design',
  'opensource',
  'security',
  'devtools',
]);

const LEGACY_TO_CANONICAL: Record<string, string> = {
  frontend: 'frontend-architecture',
  backend: 'backend-systems',
  ai: 'ai-llm-engineering',
  devops: 'devops-cloud',
  mobile: 'mobile-development',
  system_design: 'system-design',
  opensource: 'open-source',
  security: 'cybersecurity-auth',
  devtools: 'developer-tooling',
};

export function normalizeSpecializations(input: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of input) {
    const t = String(raw || '').trim();
    if (!t) continue;
    const mapped = LEGACY_TO_CANONICAL[t] || t;
    if (!ALLOWED_SPECIALIZATIONS.has(t) && !ALLOWED_SPECIALIZATIONS.has(mapped)) continue;
    const canonical = LEGACY_TO_CANONICAL[t] || mapped;
    if (!seen.has(canonical)) {
      seen.add(canonical);
      out.push(canonical);
    }
    if (out.length >= 9) break;
  }
  return out;
}

const PRESET_SET = new Set((ONBOARDING_TECH_PRESETS as readonly string[]).map((s) => s.toLowerCase()));

export function normalizeTechnologies(input: string[]): { technologies: string[]; customTechnologies: string[] } {
  const seen = new Map<string, string>();
  for (const raw of input) {
    const t = String(raw || '').trim().replace(/\s+/g, ' ');
    if (!t || t.length > 40) continue;
    const key = t.toLowerCase();
    if (!seen.has(key)) seen.set(key, t);
    if (seen.size >= 50) break;
  }
  // Prefer canonical preset casing when the name matches a preset case-insensitively.
  const presetByLower = new Map<string, string>();
  for (const p of ONBOARDING_TECH_PRESETS as readonly string[]) presetByLower.set(p.toLowerCase(), p);
  const technologies = Array.from(seen.entries()).map(([key, val]) => presetByLower.get(key) || val);
  const customTechnologies = technologies.filter((t) => !PRESET_SET.has(t.toLowerCase()));
  return { technologies, customTechnologies };
}

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

async function getUserRecord(userId: string): Promise<any> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    return await User.findById(userId);
  }
  return devStore.users.get(userId) || null;
}

async function persistUserRecord(user: any): Promise<void> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk && user?.save) {
    await user.save();
  } else {
    user.updatedAt = new Date();
    devStore.users.set(toId(user._id || user.id), user);
    saveDevStore();
  }
}

export interface OnboardingProgress {
  userId: string;
  currentStep: number;
  currentStepSlug: OnboardingStep;
  identityCompleted: boolean;
  specializationsCompleted: boolean;
  techStackCompleted: boolean;
  profileCompleted: boolean;
  completed: boolean;
  completedAt?: Date | null;
  updatedAt?: Date;
}

function defaultProgress(userId: string): OnboardingProgress {
  return {
    userId,
    currentStep: 1,
    currentStepSlug: 'identity',
    identityCompleted: false,
    specializationsCompleted: false,
    techStackCompleted: false,
    profileCompleted: false,
    completed: false,
    completedAt: null,
  };
}

function shapeProgress(userId: string, row: any): OnboardingProgress {
  const currentStep = Math.min(5, Math.max(1, Number(row?.currentStep) || 1));
  return {
    userId,
    currentStep,
    currentStepSlug: NUMBER_TO_STEP[currentStep] || 'identity',
    identityCompleted: Boolean(row?.identityCompleted),
    specializationsCompleted: Boolean(row?.specializationsCompleted),
    techStackCompleted: Boolean(row?.techStackCompleted),
    profileCompleted: Boolean(row?.profileCompleted),
    completed: Boolean(row?.completed),
    completedAt: row?.completedAt || null,
    updatedAt: row?.updatedAt,
  };
}

export async function getOnboardingProgress(userId: string): Promise<OnboardingProgress> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    let row: any = await UserOnboarding.findOne({ userId: new mongoose.Types.ObjectId(userId) }).lean();
    if (!row) {
      const created = await UserOnboarding.create({
        userId: new mongoose.Types.ObjectId(userId),
        currentStep: 1,
      });
      row = created.toObject ? created.toObject() : created;
    }
    return shapeProgress(userId, row);
  }
  let row = devStore.onboardingProgress.get(userId);
  if (!row) {
    row = {
      _id: userId,
      userId,
      currentStep: 1,
      identityCompleted: false,
      specializationsCompleted: false,
      techStackCompleted: false,
      profileCompleted: false,
      completed: false,
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.onboardingProgress.set(userId, row);
    saveDevStore();
  }
  return shapeProgress(userId, row);
}

async function saveProgress(
  userId: string,
  patch: Partial<{
    currentStep: number;
    identityCompleted: boolean;
    specializationsCompleted: boolean;
    techStackCompleted: boolean;
    profileCompleted: boolean;
    completed: boolean;
    completedAt: Date | null;
  }>
): Promise<OnboardingProgress> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const row = await UserOnboarding.findOneAndUpdate(
      { userId: new mongoose.Types.ObjectId(userId) },
      { $set: patch },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();
    return shapeProgress(userId, row);
  }
  const existing =
    devStore.onboardingProgress.get(userId) ||
    ({
      _id: userId,
      userId,
      currentStep: 1,
      identityCompleted: false,
      specializationsCompleted: false,
      techStackCompleted: false,
      profileCompleted: false,
      completed: false,
      completedAt: null,
      createdAt: new Date(),
    } as any);
  const next = { ...existing, ...patch, updatedAt: new Date() };
  devStore.onboardingProgress.set(userId, next);
  saveDevStore();
  return shapeProgress(userId, next);
}

export async function getOnboardingState(userId: string) {
  const user = await getUserRecord(userId);
  if (!user) throw new Error('User not found.');
  const progress = await getOnboardingProgress(userId);
  // If the legacy flag is set but progress row is not, reconcile.
  if ((user as any).onboardingCompleted && !progress.completed) {
    const reconciled = await saveProgress(userId, {
      currentStep: 5,
      identityCompleted: true,
      specializationsCompleted: true,
      techStackCompleted: true,
      profileCompleted: true,
      completed: true,
      completedAt: new Date(),
    });
    return { user: sanitizeUser(user), onboarding: reconciled };
  }
  return { user: sanitizeUser(user), onboarding: progress };
}

export async function updateIdentityStep(userId: string, input: unknown) {
  const parsed = OnboardingIdentitySchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Invalid identity data.');
  }
  const availability = await checkUsernameAvailability(parsed.data.username, userId);
  if (!availability.available) {
    throw new Error(availability.reason || 'This username is already taken.');
  }
  const user = await getUserRecord(userId);
  if (!user) throw new Error('User not found.');
  user.name = parsed.data.displayName;
  user.username = parsed.data.username;
  if (typeof parsed.data.avatarUrl === 'string' && parsed.data.avatarUrl) {
    user.avatarUrl = parsed.data.avatarUrl;
  }
  await persistUserRecord(user);
  const onboarding = await saveProgress(userId, {
    identityCompleted: true,
    currentStep: Math.max(2, (await getOnboardingProgress(userId)).currentStep),
  });
  return { user: sanitizeUser(user), onboarding };
}

export async function updateSpecializationsStep(userId: string, input: unknown, opts?: { markOnly?: boolean }) {
  const user = await getUserRecord(userId);
  if (!user) throw new Error('User not found.');
  if (opts?.markOnly) {
    const onboarding = await saveProgress(userId, {
      specializationsCompleted: true,
      currentStep: Math.max(3, (await getOnboardingProgress(userId)).currentStep),
    });
    return { user: sanitizeUser(user), onboarding };
  }
  const parsed = OnboardingSpecializationsSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Invalid specializations.');
  }
  const normalized = normalizeSpecializations(parsed.data.specializations);
  user.interests = normalized;
  await persistUserRecord(user);
  const onboarding = await saveProgress(userId, {
    specializationsCompleted: true,
    currentStep: Math.max(3, (await getOnboardingProgress(userId)).currentStep),
  });
  return { user: sanitizeUser(user), onboarding };
}

export async function updateTechStackStep(userId: string, input: unknown, opts?: { markOnly?: boolean }) {
  const user = await getUserRecord(userId);
  if (!user) throw new Error('User not found.');
  if (opts?.markOnly) {
    const onboarding = await saveProgress(userId, {
      techStackCompleted: true,
      currentStep: Math.max(4, (await getOnboardingProgress(userId)).currentStep),
    });
    return { user: sanitizeUser(user), onboarding };
  }
  const parsed = OnboardingTechStackSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Invalid tech stack.');
  }
  const { technologies } = normalizeTechnologies(parsed.data.technologies);
  user.skills = technologies;
  await persistUserRecord(user);
  try {
    const { syncLegacySkills } = await import('./skillService');
    await syncLegacySkills(userId, technologies);
  } catch {
    // best-effort
  }
  const onboarding = await saveProgress(userId, {
    techStackCompleted: true,
    currentStep: Math.max(4, (await getOnboardingProgress(userId)).currentStep),
  });
  return { user: sanitizeUser(user), onboarding };
}

export async function updateProfileStep(userId: string, input: unknown, opts?: { markOnly?: boolean }) {
  const user = await getUserRecord(userId);
  if (!user) throw new Error('User not found.');
  if (opts?.markOnly) {
    const onboarding = await saveProgress(userId, {
      profileCompleted: true,
      currentStep: 5,
    });
    return { user: sanitizeUser(user), onboarding };
  }
  const parsed = OnboardingProfileSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Invalid profile data.');
  }
  user.headline = parsed.data.headline || '';
  user.bio = parsed.data.bio || '';
  user.location = parsed.data.location || '';
  user.website = parsed.data.website || '';
  await persistUserRecord(user);
  const onboarding = await saveProgress(userId, {
    profileCompleted: true,
    currentStep: 5,
  });
  return { user: sanitizeUser(user), onboarding };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function ensureDefaultWorkspace(userId: string, displayName: string, accountType: 'personal' | 'team' = 'team') {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { Workspace, WorkspaceMember, Project } = await import('@klyro/db');
    const existing = await WorkspaceMember.findOne({ userId: new mongoose.Types.ObjectId(userId) })
      .select('_id')
      .lean();
    if (existing) return null;
    const title = `${displayName || 'My'}'s Workspace`;
    const slug = `${slugify(title) || 'workspace'}-${Math.floor(100 + Math.random() * 900)}`;
    const created = await Workspace.create({
      name: title,
      slug,
      ownerId: new mongoose.Types.ObjectId(userId),
      plan: 'free',
      kind: accountType,
      counters: { members: 1, projects: 1, storageBytes: 0 },
    });
    await WorkspaceMember.create({
      workspaceId: created._id,
      userId: new mongoose.Types.ObjectId(userId),
      role: 'owner',
      status: 'active',
    });
    await Project.create({
      workspaceId: created._id,
      ownerId: new mongoose.Types.ObjectId(userId),
      name: 'Starter Project',
      slug: 'starter-project',
      key: 'KLY',
      description: 'Welcome to your first Klyro project. Explore tasks, roadmaps, and collaboration.',
      color: '#2563EB',
      icon: 'folder',
      visibility: 'workspace',
      status: 'active',
    });
    return created.toObject ? created.toObject() : created;
  }
  for (const m of devStore.workspaceMembers.values()) {
    if (String((m as any).userId) === userId) return null;
  }
  const wsId = new mongoose.Types.ObjectId().toString();
  const title = `${displayName || 'My'}'s Workspace`;
  const ws = {
    _id: wsId,
    id: wsId,
    name: title,
    slug: `${slugify(title) || 'workspace'}-${Math.floor(100 + Math.random() * 900)}`,
    ownerId: userId,
    plan: 'free',
    kind: accountType,
    counters: { members: 1, projects: 0, storageBytes: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.workspaces.set(wsId, ws);
  devStore.workspaceMembers.set(`${wsId}:${userId}`, {
    id: `${wsId}:${userId}`,
    workspaceId: wsId,
    userId,
    role: 'owner',
    status: 'active',
    joinedAt: new Date(),
  });
  saveDevStore();
  return ws;
}

export async function completeOnboardingFlow(userId: string, accountType?: 'personal' | 'team') {
  const user = await getUserRecord(userId);
  if (!user) throw new Error('User not found.');
  const progress = await getOnboardingProgress(userId);
  if (!progress.identityCompleted) {
    throw new Error('Please complete your identity step first.');
  }
  user.onboardingCompleted = true;
  // Lock account separation: explicit choice wins, otherwise keep stored value.
  if (accountType === 'personal' || accountType === 'team') {
    (user as any).accountType = accountType;
  } else if ((user as any).accountType !== 'personal') {
    (user as any).accountType = 'team';
  }
  await persistUserRecord(user);
  const workspace = await ensureDefaultWorkspace(userId, (user as any).name || 'My', (user as any).accountType);
  const onboarding = await saveProgress(userId, {
    identityCompleted: true,
    specializationsCompleted: true,
    techStackCompleted: true,
    profileCompleted: true,
    completed: true,
    completedAt: new Date(),
    currentStep: 5,
  });
  return { user: sanitizeUser(user), onboarding, workspace };
}

export { defaultProgress };
