import { connectDB, Organization } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type { TeamSiteOnboardingInput } from '@klyro/types';
import { checkUsernameAvailability } from '../userService';
import { createOrganization } from './organizationService';
import { createTeam } from './teamService';
import { createProject } from './projectService';
import { createTask } from './taskService';
import { getUserWorkspaces, createWorkspace } from './workspaceService';
import { completeOnboardingFlow } from './onboardingService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v ?? '');
}

function normalizeSlug(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);
}

/**
 * Live availability check for `slug.klyro.site`.
 * Returns the normalized slug + whether it is free.
 */
export async function checkSiteSlugAvailable(rawSlug: string): Promise<{
  slug: string;
  available: boolean;
  reason?: string;
}> {
  const slug = normalizeSlug(rawSlug);
  if (slug.length < 3) {
    return { slug, available: false, reason: 'Site URL must be at least 3 characters.' };
  }
  if (!/^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])?$/.test(slug)) {
    return {
      slug,
      available: false,
      reason: 'Use lowercase letters, numbers and hyphens.',
    };
  }

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const clash = await Organization.findOne({ slug }).select('_id').lean();
    if (clash) {
      return { slug, available: false, reason: `“${slug}” is already taken.` };
    }
    return { slug, available: true };
  }

  for (const o of devStore.organizations.values()) {
    if (o.deletedAt) continue;
    if (String(o.slug || '') === slug) {
      return { slug, available: false, reason: `“${slug}” is already taken.` };
    }
  }
  return { slug, available: true };
}

/** Seed starter tasks for the first project with proper onboarding copy. */
function seedStarterTasks(useCases: string[], projectName: string, workType: string): Array<{ title: string; description: string }> {
  return [
    {
      title: 'Explore your new project workspace',
      description: 'Welcome to Klyro! Use this starter task to explore key features:\n• Add acceptance criteria to define requirements\n• Break down work into subtasks\n• Link related tasks and track dependencies\n• Collaborate with comments and team activity',
    },
    {
      title: `Plan deliverables for ${projectName || 'your team'}`,
      description: 'Set priorities, assign work items to team members, and define due dates to keep progress on schedule.',
    },
    {
      title: 'Invite teammates and collaborate',
      description: 'Add members to your space, configure project permissions, and start collaborating in real-time.',
    },
  ];
}

/**
 * Full Team Site provisioning (Jira-style launch):
 * 1. Updates identity (username/name/avatar) when supplied.
 * 2. Ensures a personal workspace exists (projects require one).
 * 3. Creates the Site (= Organization) with slug + work-type industry.
 * 4. Creates a starter team + first project under the site.
 * 5. Seeds up-to-3 starter tasks from the chosen use cases.
 * 6. Marks onboarding complete.
 */
export async function completeTeamSiteOnboarding(
  userId: string,
  input: TeamSiteOnboardingInput
): Promise<{ user: any; workspace: any; site: any; team: any; project: any; tasks: any[] }> {
  const slug = normalizeSlug(input.siteSlug);
  const availability = await checkSiteSlugAvailable(slug);
  if (!availability.available) {
    throw new Error(availability.reason || 'This site URL is not available.');
  }

  // 1. Identity (only when the caller supplies it — returning users skip this).
  let user: any = null;
  const wantsIdentity = Boolean(input.username || input.name);
  if (wantsIdentity && (!input.username || !input.name)) {
    throw new Error('Please provide both your display name and username.');
  }
  if (input.username && input.name) {
    const check = await checkUsernameAvailability(input.username, userId);
    if (!check.available) throw new Error(check.reason || 'Username is not available.');
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      const { User } = await import('@klyro/db');
      user = await User.findById(userId);
    } else {
      user = devStore.users.get(userId);
    }
    if (!user) throw new Error('User not found.');
    user.username = input.username.toLowerCase().trim();
    user.name = input.name.trim();
    if (input.avatarUrl) user.avatarUrl = input.avatarUrl;
    if (mongoOk && (user as any).save) await (user as any).save();
  }

  // 2. Ensure workspace.
  let workspaces: any[] = [];
  try {
    workspaces = await getUserWorkspaces(userId);
  } catch {
    workspaces = [];
  }
  let workspace = workspaces[0] || null;
  if (!workspace) {
    const fallbackName = input.name ? `${input.name.trim()}'s Workspace` : 'My Workspace';
    workspace = await createWorkspace(userId, fallbackName);
  }
  const workspaceId = toId((workspace as any)._id || (workspace as any).id);

  // 3. Create the site (= organization). Work type maps to industry.
  const site = await createOrganization(userId, {
    name: input.siteName.trim(),
    slug,
    industry: input.workType,
    description: input.useCases.length > 0 ? `Goals: ${input.useCases.join(', ')}` : '',
    logoUrl: '',
    size: '',
  } as any);
  const siteId = toId((site as any).id || (site as any)._id);

  // 4. Starter team + first project.
  let team: any = null;
  try {
    team = await createTeam(userId, {
      organizationId: siteId,
      workspaceId,
      name: `${input.siteName.trim()} Team`,
      description: 'Default team for your new site.',
      color: '#2563EB',
      icon: 'rocket',
      visibility: 'workspace',
    } as any);
  } catch (err) {
    // Team creation is best-effort; the site + project still launch.
    console.error('[teamSite] starter team creation failed:', (err as Error).message);
  }

  const projectKey =
    input.projectName
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 4) || 'TEAM';

  const project = await createProject(workspaceId, userId, {
    name: input.projectName.trim(),
    key: projectKey,
    description: `First project in ${input.siteName.trim()} — created during team site onboarding.`,
    color: '#2563EB',
    visibility: 'workspace',
    organizationId: siteId,
    ownerTeamId: team ? toId((team as any).id || (team as any)._id) : null,
  });
  const projectId = toId((project as any)._id || (project as any).id);

  // 5. Seed starter tasks with proper onboarding copy.
  const tasks: any[] = [];
  const starterTemplates = seedStarterTasks(input.useCases, input.projectName.trim(), input.workType);
  const statuses = ['todo', 'in_progress', 'todo'];
  for (let i = 0; i < starterTemplates.length; i++) {
    try {
      const t = await createTask(projectId, workspaceId, userId, {
        title: starterTemplates[i].title,
        description: starterTemplates[i].description,
        status: statuses[i % statuses.length],
        priority: i === 0 ? 'high' : 'medium',
        projectId,
      } as any);
      tasks.push(toJSON(t as any) ?? t);
    } catch (err) {
      console.error('[teamSite] seed task failed:', (err as Error).message);
    }
  }

  // 6. Mark onboarding complete (ensures workspace + completed flag).
  let completedUser = user;
  try {
    const done = await completeOnboardingFlow(userId);
    completedUser = (done as any).user || user;
  } catch {
    // Non-fatal: site is provisioned; the UI can still launch.
  }

  if (!completedUser) {
    const { getUserById } = await import('../userService');
    completedUser = await getUserById(userId);
  }

  return {
    user: completedUser ? toJSON(completedUser) ?? completedUser : null,
    workspace: toJSON(workspace as any) ?? workspace,
    site: toJSON(site as any) ?? site,
    team: team ? toJSON(team as any) ?? team : null,
    project: toJSON(project as any) ?? project,
    tasks,
  };
}
