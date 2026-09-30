# Multi-Tenancy and Permissions

## Tenant isolation
- **Shared database, shared schema, `org_id` on every row.**
- PostgreSQL **Row-Level Security**: each request sets `SET LOCAL app.org_id = '...'`; policies restrict all reads/writes to it.
- Object storage keys are prefixed `org/{orgId}/...`; cache keys and search indexes include the org.
- Enterprise option (P2): dedicated database or schema per tenant.
- Automated test: for every table, verify a query under Org A never returns Org B rows.

## Roles
### Organization roles
| Role | Can |
|---|---|
| Owner | Everything, incl. billing, delete org, transfer ownership |
| Admin | Manage members, spaces, security settings, integrations |
| Member | Create projects/tasks in spaces they can access |
| Guest | Only explicitly shared projects; no member directory |
| Billing (P1) | Billing only, no work access |

### Space / project roles
| Role | Can |
|---|---|
| Space Admin | Configure space, manage its projects and access |
| Project Lead | Configure project, workflow, milestones |
| Contributor | Create and edit tasks, comment |
| Viewer | Read only |

## Permission evaluation
```text
allow(user, action, resource) =
   org_role(user).permits(action)
   AND (resource.visibility == public_in_org OR has_explicit_grant(user or user's teams, resource or its ancestors))
   AND NOT denied_by_policy(user, resource)   # e.g. IP allowlist, SSO-required
```
Grants inherit downward: Space > Project > Task. A lower level can **restrict** (make private) but the effective role is the most specific grant.

## Permission matrix (excerpt)
| Action | Owner | Admin | Member | Guest |
|---|---|---|---|---|
| Invite members | Y | Y | N (setting) | N |
| Create space | Y | Y | setting | N |
| Create project | Y | Y | Y (in accessible space) | N |
| Delete project | Y | Y | Lead only | N |
| Edit workflow | Y | Y | Lead only | N |
| View audit log | Y | Y | N | N |
| Manage billing | Y | N | N | N |
| Create API key | Y | Y | N | N |

## Implementation
- Central `can(ctx, action, resource)` function; UI receives a `permissions` object per resource to hide/disable controls.
- Actions are strings: `project.create`, `task.edit`, `member.invite`. Stored as a registry so custom roles (P1) are possible.
- Never trust the client. Return `404` (not `403`) for resources the user cannot know exist.
- Last Owner cannot be removed or demoted.

## Identity (enterprise)
SSO via SAML/OIDC, SCIM provisioning and deprovisioning, enforced MFA, domain verification, session policies. Details in `../04-enterprise/security-and-compliance.md`.
