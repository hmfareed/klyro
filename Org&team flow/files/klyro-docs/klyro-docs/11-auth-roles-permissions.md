# 11 — Authentication, Roles & Permissions

_Add-on._

## 1. Authentication

| Item | Decision |
|------|----------|
| Library | Auth.js (NextAuth v5) with the MongoDB adapter. Clerk or Better Auth are acceptable alternatives; the rest of this doc is provider-agnostic |
| Sign-in methods | Email + password (Argon2id or bcrypt), magic link, GitHub, Google |
| Sessions | Database sessions or signed JWT in an `HttpOnly; Secure; SameSite=Lax` cookie |
| Email verification | Required before: posting publicly, creating public projects, sending invites, joining video calls as host |
| Password reset | Single-use token (hash stored), 30-minute expiry, invalidates all sessions |
| 2FA | TOTP; **mandatory for platform staff**, optional for users, recommended for workspace owners |
| Account linking | Same verified email links providers; require re-auth before linking |
| Brute-force protection | Rate limits per IP and per account + progressive delay ([14](14-rules-restrictions-rate-limiting.md)) |
| Account deletion | Soft delete + 30-day grace, then anonymize content that must remain (messages, activity) |

### GitHub login vs GitHub App
Two separate things. **OAuth login** identifies the person. The **GitHub App** (see [03](03-integration-strategy.md)) is installed on a workspace/org to sync repos. Do not reuse one for the other.

### Realtime and video tokens
- `/api/realtime-token` returns a JWT (`sub`, `workspaceIds`, 2 min expiry) signed with `REALTIME_JWT_SECRET`.
- `/api/livekit-token` returns a LiveKit access token scoped to one room ([16](16-video-calls-and-meetings.md)).

## 2. Role layers

```mermaid
flowchart TB
  P["Platform role: user / moderator / admin / super_admin"]
  W["Workspace role: owner / admin / member / guest"]
  PR["Project role: owner / maintainer / contributor / viewer"]
  P -.staff only.-> ADM[/admin panel/]
  W --> PR
  PR --> RES["Resources: tasks, roadmap, chat, files, meetings"]
```

Effective project permission = the **highest** of: explicit project role, or the workspace role's implied project role (workspace owners/admins are implicit project owners/maintainers of all workspace projects unless a project is marked "restricted").

## 3. Workspace roles

| Capability | Owner | Admin | Member | Guest |
|-----------|:----:|:----:|:----:|:----:|
| Delete workspace / transfer ownership | ✅ | ❌ | ❌ | ❌ |
| Billing & plan | ✅ | ✅ (view) | ❌ | ❌ |
| Manage workspace members & roles | ✅ | ✅ | ❌ | ❌ |
| Create projects | ✅ | ✅ | ✅ (if allowed in settings) | ❌ |
| See all workspace projects | ✅ | ✅ | Only visible ones | Only invited ones |
| Manage integrations (workspace-level) | ✅ | ✅ | ❌ | ❌ |
| Create teams | ✅ | ✅ | ❌ | ❌ |
| Use AI assistant | ✅ | ✅ | ✅ | Configurable |

## 4. Project roles

| Capability | Owner | Maintainer | Contributor | Viewer |
|-----------|:----:|:----:|:----:|:----:|
| Delete / archive / transfer project | ✅ | ❌ | ❌ | ❌ |
| Change visibility (public/private) | ✅ | ❌ | ❌ | ❌ |
| Edit settings, rules, automations | ✅ | ✅ | ❌ | ❌ |
| Invite / remove members, change roles | ✅ | ✅ (not owners) | ❌ | ❌ |
| Approve join requests | ✅ | ✅ | ❌ | ❌ |
| Create / edit roadmap, milestones | ✅ | ✅ | Propose (comment) | ❌ |
| Create tasks | ✅ | ✅ | ✅ | ❌ |
| Edit any task | ✅ | ✅ | Own / assigned only (rule-dependent) | ❌ |
| Assign / distribute tasks | ✅ | ✅ | Claim from pool only | ❌ |
| Track time, use timers | ✅ | ✅ | ✅ (own) | ❌ |
| Edit others' time entries | ✅ | ✅ | ❌ | ❌ |
| Comment, react | ✅ | ✅ | ✅ | ✅ (if enabled) |
| Chat in project channels | ✅ | ✅ | ✅ | Read-only |
| Schedule meetings | ✅ | ✅ | ✅ | ❌ |
| Join meetings | ✅ | ✅ | ✅ | ✅ (listen only unless promoted) |
| Manage files | ✅ | ✅ | Upload / edit own | View |
| View progress & reports | ✅ | ✅ | ✅ | ✅ |
| Export roadmap | ✅ | ✅ | ✅ | ✅ (if enabled) |
| Connect integrations | ✅ | ✅ | ❌ | ❌ |

### Public (anonymous or non-member) access
For `visibility: 'public'` projects, non-members can **read**: overview, roadmap (if `publicRoadmap` on), public posts, public milestones progress. They cannot see: private channels, meetings, member-only files, time entries, task comments unless the owner opts in (`publicTasks`). Non-members can follow, bookmark and request to join.

## 5. Platform roles

| Role | Scope |
|------|-------|
| `user` | Normal user |
| `moderator` | Review reports, hide/remove content, warn, temporary suspend (≤ 7 days) |
| `admin` | Moderator + manage users, workspaces, feature flags, rate-limit overrides, announcements |
| `super_admin` | Admin + manage staff roles, system config, destructive actions, audit log export |

See [13](13-admin-panel-and-flow.md).

## 6. Policy engine

One function, used everywhere (route handlers, server actions, realtime joins, AI retrieval, worker jobs):

```ts
// packages/core/src/policy.ts
type Action =
  | 'project.read' | 'project.update' | 'project.delete' | 'project.invite'
  | 'task.create' | 'task.update' | 'task.assign' | 'task.claim' | 'task.delete'
  | 'roadmap.edit' | 'roadmap.export' | 'timer.use' | 'timer.editOthers'
  | 'channel.read' | 'channel.post' | 'meeting.schedule' | 'meeting.join'
  | 'integration.manage' | 'report.view';

export async function can(ctx: Ctx, action: Action, resource: Resource): Promise<boolean> {
  if (ctx.user.status !== 'active') return false;
  const role = await resolveProjectRole(ctx.user.id, resource.projectId); // cached in Redis 60s
  if (!role) return resource.visibility === 'public' && PUBLIC_READ.has(action);
  return MATRIX[role].has(action) && (await passesProjectRules(ctx, action, resource));
}

export async function assertCan(ctx: Ctx, action: Action, resource: Resource) {
  if (!(await can(ctx, action, resource))) throw new ForbiddenError(action);
}
```

Guidance:
- **Deny by default.** Unknown action or missing role returns false.
- Return **404 instead of 403** for private resources so their existence is not leaked.
- Project rules (e.g. "contributors can only edit their own tasks") are evaluated inside `passesProjectRules`.
- Cache invalidation: publish `permissions.changed:{projectId}` when members/roles change; delete Redis keys and disconnect affected socket rooms.
- Write tests as a table: role × action × resource state → expected result. This matrix is the most valuable test file in the codebase.

## 7. Invitation and ownership edge cases

- A project must always have at least one owner; block the last owner from leaving or demoting themselves.
- Ownership transfer requires the new owner to accept and the old owner to re-authenticate.
- Removing a member: unassign or reassign their open tasks (prompt the maintainer), end their active timer, remove from project channels, revoke realtime rooms, keep their historical activity/comments attributed.
- Suspended users keep their data but fail `can()` for every action.

## 8. Service accounts

- `Klyro Automation` (rules), `GitHub` / `Vercel` (integration events) appear as actors in activity with distinct icons.
- API keys (P2, "Public API platform" is V3 in the PDF): hashed at rest, scoped to a workspace, with per-key rate limits.
