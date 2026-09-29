import { ProjectRole, WorkspaceRole } from '@klyro/types';

export type Action =
  | 'project.read'
  | 'project.update'
  | 'project.delete'
  | 'project.invite'
  | 'task.create'
  | 'task.update'
  | 'task.assign'
  | 'task.claim'
  | 'task.delete'
  | 'roadmap.edit'
  | 'roadmap.export'
  | 'timer.use'
  | 'timer.editOthers'
  | 'channel.read'
  | 'channel.post'
  | 'meeting.schedule'
  | 'meeting.join'
  | 'integration.manage'
  | 'report.view';

export interface AuthContext {
  userId: string;
  workspaceId: string;
  workspaceRole: WorkspaceRole;
  projectRole?: ProjectRole;
  status: 'active' | 'suspended' | 'banned' | 'deleted';
}

export interface ResourceContext {
  projectId?: string;
  workspaceId: string;
  visibility?: 'private' | 'workspace' | 'public';
  ownerId?: string;
  assigneeIds?: string[];
}

const PUBLIC_READ_ACTIONS = new Set<Action>([
  'project.read',
  'roadmap.export',
  'report.view',
]);

const PROJECT_ROLE_MATRIX: Record<ProjectRole, Set<Action>> = {
  owner: new Set<Action>([
    'project.read',
    'project.update',
    'project.delete',
    'project.invite',
    'task.create',
    'task.update',
    'task.assign',
    'task.claim',
    'task.delete',
    'roadmap.edit',
    'roadmap.export',
    'timer.use',
    'timer.editOthers',
    'channel.read',
    'channel.post',
    'meeting.schedule',
    'meeting.join',
    'integration.manage',
    'report.view',
  ]),
  maintainer: new Set<Action>([
    'project.read',
    'project.update',
    'project.invite',
    'task.create',
    'task.update',
    'task.assign',
    'task.claim',
    'task.delete',
    'roadmap.edit',
    'roadmap.export',
    'timer.use',
    'timer.editOthers',
    'channel.read',
    'channel.post',
    'meeting.schedule',
    'meeting.join',
    'integration.manage',
    'report.view',
  ]),
  contributor: new Set<Action>([
    'project.read',
    'task.create',
    'task.update', // Restricted to assigned/claimed in rules
    'task.claim',
    'roadmap.export',
    'timer.use',
    'channel.read',
    'channel.post',
    'meeting.schedule',
    'meeting.join',
    'report.view',
  ]),
  viewer: new Set<Action>([
    'project.read',
    'roadmap.export',
    'channel.read',
    'meeting.join',
    'report.view',
  ]),
};

export class ForbiddenError extends Error {
  constructor(action: Action) {
    super(`Forbidden: You do not have permission to perform ${action}`);
    this.name = 'ForbiddenError';
  }
}

/**
 * Evaluates whether an authenticated context has authorization to execute an action
 * according to the Klyro Policy Engine specification (Doc 11).
 */
export function can(ctx: AuthContext, action: Action, resource: ResourceContext): boolean {
  if (ctx.status !== 'active') return false;

  // Workspace owner / admin inherits owner/maintainer on workspace projects
  let effectiveRole = ctx.projectRole;
  if (!effectiveRole) {
    if (ctx.workspaceRole === 'owner') effectiveRole = 'owner';
    else if (ctx.workspaceRole === 'admin') effectiveRole = 'maintainer';
  }

  // Public resource check
  if (!effectiveRole) {
    return resource.visibility === 'public' && PUBLIC_READ_ACTIONS.has(action);
  }

  const allowedActions = PROJECT_ROLE_MATRIX[effectiveRole];
  if (!allowedActions || !allowedActions.has(action)) {
    return false;
  }

  // Contributor task update rule: can only update if assigned or reporter
  if (effectiveRole === 'contributor' && action === 'task.update') {
    if (resource.assigneeIds && !resource.assigneeIds.includes(ctx.userId)) {
      return false;
    }
  }

  return true;
}

export function assertCan(ctx: AuthContext, action: Action, resource: ResourceContext): void {
  if (!can(ctx, action, resource)) {
    throw new ForbiddenError(action);
  }
}

export * from './auth';
export * from './ratelimit';
export * from './userService';
export * from './devStore';
export * from './services';
export * from './security';

