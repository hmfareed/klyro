/**
 * UI reader for the central org permission registry
 * (`packages/core/src/security/orgPermissions.ts`,
 * `01-architecture/multi-tenancy-and-rbac.md`).
 *
 * Rule: controls hide/disable from `org.permissions` (computed server-side
 * from role + org policy settings). The static fallback below is only for
 * payloads that predate the field — mutations always re-check server-side.
 */

export type OrgAction =
  | 'member.invite'
  | 'member.remove'
  | 'member.changeRole'
  | 'member.suspend'
  | 'space.create'
  | 'project.create'
  | 'project.delete'
  | 'team.create'
  | 'team.manage'
  | 'org.update'
  | 'org.delete'
  | 'ownership.transfer'
  | 'billing.manage'
  | 'audit.view'
  | 'apikey.manage'
  | 'webhook.manage'
  | 'sso.manage';

type OrgLike = {
  myRole?: string | null;
  permissions?: Partial<Record<OrgAction, boolean>> | null;
  settings?: Record<string, any> | null;
} | null | undefined;

/** Conservative static fallback when the payload has no `permissions`. */
function fallback(role: string | null | undefined, action: OrgAction): boolean {
  if (role === 'owner') return true;
  if (role === 'admin') {
    return action !== 'org.delete' && action !== 'ownership.transfer' && action !== 'billing.manage';
  }
  if (role === 'member') {
    return action === 'project.create';
  }
  return false;
}

export function canOrg(org: OrgLike, action: OrgAction): boolean {
  if (!org) return false;
  const fromServer = org.permissions?.[action];
  if (typeof fromServer === 'boolean') return fromServer;
  return fallback(org.myRole, action);
}

/** Any-admin convenience: owns at least one of the given actions. */
export function canAny(org: OrgLike, actions: OrgAction[]): boolean {
  return actions.some((a) => canOrg(org, a));
}
