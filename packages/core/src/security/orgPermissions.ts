import type { OrganizationRole } from '@klyro/types';

/**
 * Central org permission registry — `01-architecture/multi-tenancy-and-rbac.md`.
 *
 * - Actions are strings in one registry so custom roles (P1) are possible.
 * - `orgCan(role, action, settings?)` is the single evaluator for
 *   organization-level grants. Resource-level checks (space/project/lead,
 *   IP allowlist, SSO-required) layer on top in the service layer.
 * - The UI never invents its own matrix: `GET organization` ships a
 *   `permissions` object computed here; controls hide/disable from it.
 * - Never trust the client: every mutation re-checks server-side and
 *   returns 404 (not 403) for resources the caller cannot know exist.
 */

/** Action registry. Read `member.invite` as "may invite members", etc. */
export const ORG_ACTIONS = [
  'member.invite',
  'member.remove',
  'member.changeRole',
  'member.suspend',
  'space.create',
  'project.create',
  'project.delete',
  'team.create',
  'team.manage',
  'org.update',
  'org.delete',
  'ownership.transfer',
  'billing.manage',
  'audit.view',
  'apikey.manage',
  'webhook.manage',
  'sso.manage',
] as const;

export type OrgAction = (typeof ORG_ACTIONS)[number];

/** Org policy knobs that flip the "(setting)" cells of the permission matrix. */
export interface OrgPolicySettings {
  membersCanCreateSpaces?: boolean;
  onlyAdminsCreateTeams?: boolean;
  /** UI label for the same concept as onlyAdminsCreateTeams (kept in sync by settings UI). */
  whoCanCreateTeams?: 'owner_admin' | 'any_member' | string;
  whoCanCreateProjects?: 'owner_admin' | 'all_members' | string;
  membersCanInvite?: boolean;
}

/** Static grants: owner/admin/member/guest before policy settings apply. */
const STATIC_GRANTS: Record<OrganizationRole, ReadonlySet<string>> = {
  owner: new Set(ORG_ACTIONS),
  admin: new Set(
    ORG_ACTIONS.filter((a) => a !== 'org.delete' && a !== 'ownership.transfer' && a !== 'billing.manage')
  ),
  // Member defaults live in settingGrant (whoCanCreateProjects /
  // membersCanCreateSpaces / team policy). Static set stays empty on purpose.
  member: new Set([]),
  guest: new Set([]),
};

/**
 * Setting-gated grants for the member role. Defaults preserve backend
 * behavior (members can create spaces/teams unless restricted; cannot
 * invite). `whoCanCreate*` (settings UI) and the legacy boolean flags are
 * honored together so the two key styles cannot drift apart.
 */
function settingGrant(action: OrgAction, settings?: OrgPolicySettings | null): boolean {
  switch (action) {
    case 'space.create':
    case 'project.create':
      if (settings?.whoCanCreateProjects === 'owner_admin') return false;
      return settings?.membersCanCreateSpaces ?? true;
    case 'team.create':
      if (settings?.whoCanCreateTeams === 'owner_admin') return false;
      if (settings?.whoCanCreateTeams === 'any_member') return true;
      return !(settings?.onlyAdminsCreateTeams ?? false);
    case 'member.invite':
      return settings?.membersCanInvite ?? false;
    default:
      return false;
  }
}

export function orgCan(
  role: OrganizationRole | string | null | undefined,
  action: OrgAction,
  settings?: OrgPolicySettings | null
): boolean {
  if (!role || !(ORG_ACTIONS as readonly string[]).includes(action)) return false;
  if (role === 'owner' || role === 'admin') return STATIC_GRANTS[role as OrganizationRole].has(action);
  if (role === 'member') return settingGrant(action, settings);
  return false;
}

/** Full permission map for a role — shipped to the UI as `org.permissions`. */
export function orgPermissions(
  role: OrganizationRole | string | null | undefined,
  settings?: OrgPolicySettings | null
): Record<OrgAction, boolean> {
  const out = {} as Record<OrgAction, boolean>;
  for (const a of ORG_ACTIONS) out[a] = orgCan(role, a, settings);
  return out;
}

/** Service-layer assert. Throws a generic error; routes map to 404/400. */
export function assertOrgCan(
  role: OrganizationRole | string | null | undefined,
  action: OrgAction,
  settings?: OrgPolicySettings | null
): void {
  if (!orgCan(role, action, settings)) {
    throw new Error(`You do not have permission to ${action.replace('.', ' ')}.`);
  }
}
