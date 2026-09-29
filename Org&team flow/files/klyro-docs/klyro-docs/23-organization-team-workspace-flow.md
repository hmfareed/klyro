# 23 — Organization, Team & Project Hierarchy (Full Flow)

_Add-on. Written against the current dashboard UI (org switcher, "None selected" state, Home stat cards, Organization/Teams/Projects nav). Covers what happens when an organization is created, selected, or switched; how teams are created under an organization; how people are invited to the organization; and how they get placed into specific teams (Frontend, Backend, Web, ...)._

## 0. Terminology note (read this first)

Earlier files in this set (08, 10, 11, 19) used **"Workspace"** as the name of the top-level tenant. Your actual UI calls that same top-level tenant **"Organization"** (the switcher at the top of the sidebar), and the greeting text "Here's what's happening across your **workspace** today" uses "workspace" informally to mean *the currently selected organization's environment* — not a separate database entity. This file uses **Organization** as the canonical name going forward and treats "workspace" as a synonym for "whatever organization (or Personal context) is currently selected."

If you want the rest of the doc set (08, 10, 11, 13, 19, 21) renamed from `workspace*` to `organization*` for consistency, say so and it's a mechanical pass — nothing in this file depends on doing that rename first.

One UI element I'm inferring rather than confirming: the row directly under the organization switcher, showing your own name with a chevron. I'm treating it as an **account switcher** (which signed-in Klyro identity you're acting as — relevant if you ever support multiple logged-in accounts, like Slack), separate from the organization switcher above it. If it's meant to be something else, the rest of this design doesn't change — only §3.3 would need adjusting.

## 1. The four levels, in one picture

```mermaid
flowchart TB
  U[User account] -->|has a| PERS["Personal context (always exists, just you)"]
  U -->|member of 0..N| ORG[Organization]
  ORG -->|has 0..N| TEAM["Team (Frontend, Backend, Web, Design...)"]
  ORG -->|has 0..N| PROJ[Project]
  TEAM -->|owns 0..N| PROJ
  TEAM -->|has 1..N| TM["Team member (a subset of org members)"]
  ORG -->|has 1..N| OM["Organization member"]
  OM -.->|"a person can belong to 0..N teams"| TM
  PROJ -->|has 1..N| PM["Project member (may include people outside the owning team)"]
```

| Level | Analogous to | Who can create it | Holds |
|-------|---------------|-------------------|-------|
| **Personal** | GitHub's personal account | Exists automatically, no creation step | Your own private projects/tasks, nobody else |
| **Organization** | GitHub org / Slack workspace | Any signed-in user | Members, teams, projects, billing, org-wide settings |
| **Team** | GitHub team / Slack channel-group | Org owner/admin (self-serve creation optional) | A named subset of org members, a default channel, default project visibility |
| **Project** | A repo / board | Org owner/admin/maintainer, or team lead if allowed | Tasks, roadmap, chat, meetings, files (per file 19) |

**Why Personal exists:** it's what you're in before you ever create or join an organization — this is the state in your screenshot (`ORGANIZATION: None selected`, `Team Members: 1`). It always has exactly one member (you), can't be invited to, and can't have teams. It's a lightweight fallback, not a degraded organization — some users may stay here forever if they only use Klyro solo.

## 2. Data model additions

Extends [10 — Database Schema](10-database-schema.md). Two new collections; `projects` gains two fields.

### `organizations` (rename target for today's `workspaces`)
| Field | Notes |
|-------|-------|
| name, slug (unique), logoUrl | |
| ownerId | the sole "cannot be removed without transfer" owner |
| plan, limits | as in file 14 |
| size, industry | optional, asked at creation for onboarding copy only |
| settings | `{ defaultProjectVisibility, whoCanCreateTeams: 'owner_admin'\|'any_member', whoCanCreateProjects, allowedEmailDomains[], autoJoinByDomain: bool }` |
| counters | `{ members, teams, projects }` |

### `organizationMembers` (rename target for today's `workspaceMembers`)
`organizationId, userId, role ('owner'|'admin'|'member'|'guest'), title, invitedBy, joinedAt, status ('active'|'suspended')`
Index: unique `{organizationId, userId}`.

### `teams` (new)
| Field | Notes |
|-------|-------|
| organizationId | |
| name, slug (unique per org) | e.g. "Frontend", slug `frontend` |
| description | |
| icon, color | same curated icon/token set as roadmap items ([20](20-roadmap-builder-and-export.md#2-item-types-and-default-icons)) so Team and Roadmap pickers share one component |
| visibility | `'open'` (any org member can join) or `'invite_only'` |
| defaultProjectVisibility | projects created under this team default to this |
| leadIds | ObjectId[], usually 1, allows co-leads |
| counters | `{ members, projects }` |

### `teamMembers` (new)
`teamId, organizationId, userId, role ('lead'|'member'), joinedAt`
Index: unique `{teamId, userId}`; `{organizationId, userId}` (fast "what teams is this person on").

### `projects` — two fields added to the schema in file 10
```ts
{
  ...,
  organizationId,                 // renamed from workspaceId
  ownerTeamId: ObjectId | null,   // the one team this project "belongs to" on the Teams page; null = org-wide / cross-team
  contributingTeamIds: ObjectId[] // other teams explicitly given access, for cross-team projects
}
```
`projectMembers` (file 10) is unchanged: project membership is still its own list, so a project member doesn't have to be on the owning team, and being on the owning team doesn't automatically make someone a project member (see §7 for the opt-in auto-add rule).

## 3. The organization switcher

### 3.1 States

```mermaid
stateDiagram-v2
  [*] --> NoOrgSelected: "first login / no org created yet"
  NoOrgSelected --> OrgSelected: pick an org from the dropdown
  NoOrgSelected --> CreatingOrg: click "Create organization"
  CreatingOrg --> OrgSelected: wizard completes
  OrgSelected --> OrgSelected: switch to a different org
  OrgSelected --> NoOrgSelected: "explicitly switch to Personal"
```

`None selected` (your screenshot) is not an error state — it's Personal. The dropdown always has an entry named **Personal** pinned at the top, then every organization you belong to, then **+ Create organization** at the bottom.

### 3.2 What happens when you pick an organization from the dropdown

1. Client stores the choice (`localStorage.lastOrgId` + a `lastOrgSlug` cookie so a fresh page load and SSR agree before hydration).
2. Route changes to `/o/[orgSlug]` (replaces the earlier `/w/[workspaceSlug]` convention in file 08 — same idea, new prefix).
3. Server re-resolves the user's **organization role** for the new org and refreshes the cached permission set ([11](11-auth-roles-permissions.md)).
4. Sidebar re-renders: Projects, Tasks, Roadmaps, Calendar, Teams, Chat, Meetings now query `organizationId = newOrg`.
5. Home's four stat cards re-fetch scoped to the new org:

| Card | Query |
|------|-------|
| Active Projects | `projects` where `organizationId = org` and `status='active'` |
| Open Tasks | `tasks` where `projectId ∈ org's projects` and assignee = me (or all, per a toggle) and not done |
| Upcoming Meetings | `meetings` where `organizationId = org`, `scheduledStart > now`, I'm a participant |
| Team Members | `organizationMembers` count where `organizationId = org` and `status='active'` |

6. Realtime client leaves the previous `org:{oldId}` socket room and joins `org:{newId}` (and re-joins whichever project/channel rooms are relevant to the new org's recent activity).
7. "Recently viewed" projects/teams in the switcher's own dropdown are per-org, so switching doesn't show stale recents from another org.

### 3.3 The account switcher (secondary row, name + chevron)

Distinct from the org switcher: this is about **which signed-in identity** you're acting as, not which org. For most users it's a no-op display (your name, a link to your profile, "Sign out"). It only becomes a real switcher if you later support multiple simultaneously-logged-in Klyro accounts. Keep it simple until there's a concrete need — don't build multi-account infrastructure speculatively.

## 4. Creating an organization

```mermaid
flowchart TD
  A["Org switcher > + Create organization"] --> B["Name + auto-suggested slug (editable)"]
  B --> C["Logo (optional), size, industry (optional, for onboarding copy)"]
  C --> D["Create"]
  D --> E["Server: create organizations doc, organizationMembers (creator = owner)"]
  E --> F["Auto-create: #general org channel, default org settings"]
  F --> G{"Offer: create your first team?"}
  G -- Yes --> H["Team quick-create: pick from Frontend/Backend/Design/QA templates or name your own, multi-select allowed"]
  G -- Skip --> I["Land on org Home"]
  H --> I
  I --> J["Setup checklist: invite teammates, create a team, create a project, connect GitHub"]
```

Notes:
- Org creation is a **single transaction**: `organizations` insert + `organizationMembers` insert (role `owner`) + default channel. If any step fails, roll back — an organization should never exist without exactly one owner.
- Slug uniqueness is global (organizations are addressable at `/o/[slug]`), not per-user. Suggest-and-check as they type, same pattern as project keys in file 19.
- The team quick-create step is optional by design — some orgs are small enough that "no teams, just one project list" is the right shape for months. Nothing else in the product should require a team to exist.
- Creating an org does **not** move your existing Personal projects into it. Personal and Organization projects are separate collections of data; moving a project between them is a deliberate "Transfer project" action (mirrors the project transfer flow in file 19 §9, target changes from "another workspace" to "another organization or Personal").

## 5. Organization roles

Same four roles as file 11's workspace-role table, renamed:

| Capability | Owner | Admin | Member | Guest |
|-----------|:----:|:----:|:----:|:----:|
| Delete org / transfer ownership | ✅ | ❌ | ❌ | ❌ |
| Billing | ✅ | ✅ (view) | ❌ | ❌ |
| Invite / remove org members, change roles | ✅ | ✅ | ❌ | ❌ |
| Create teams | ✅ | ✅ | ✅ if `settings.whoCanCreateTeams = 'any_member'` | ❌ |
| Create projects | ✅ | ✅ | ✅ if allowed | ❌ |
| See all teams and projects (even ones they're not on) | ✅ | ✅ | Only ones they're a member of, plus any `visibility: 'open'` team | Only explicitly invited |
| Manage org-wide integrations | ✅ | ✅ | ❌ | ❌ |

Exactly one owner at a time; the last owner cannot leave or demote themselves without transferring ownership first (identical rule to file 11 §7, now at the org level instead of workspace level).

## 6. Creating a team

### 6.1 Flow

```mermaid
flowchart TD
  A["Teams page > + New team"] --> B{"Start from"}
  B --> B1["Template: Frontend / Backend / Web / Design / QA / DevOps / Product / Marketing"]
  B --> B2["Blank: pick your own name"]
  B1 --> C["Name auto-filled (editable), icon + color auto-set (editable)"]
  B2 --> C2["Name, pick icon + color from the same picker as roadmap items"]
  C & C2 --> D["Description (optional)"]
  D --> E["Visibility: Open (any org member can self-join) or Invite-only"]
  E --> F["Add initial members (optional — can also do this after, see §7)"]
  F --> G[Create]
  G --> H["Auto-create: team's #general channel, team appears on Teams page and in the sidebar's team list"]
```

Templates just pre-fill name/icon/color/description — they don't create any special behavior. "Frontend", "Backend", "Web", "Mobile", "Design", "QA", "DevOps", "Product", "Marketing", "Support" ship as starting suggestions; nothing stops a custom name.

### 6.2 Team settings
Renaming, changing icon/color, changing visibility, archiving (soft — history stays, hidden from active lists), deleting (blocked if the team owns active projects; must reassign or archive those projects first, same guard pattern as file 19 §9's project delete).

### 6.3 Who can create teams
Governed by `organization.settings.whoCanCreateTeams`. Two sane defaults to offer at org creation: `owner_admin` (structured, fewer teams, good for small/medium orgs) or `any_member` (self-serve, good for larger orgs where you want organic team formation — mirrors how Slack channels work). Either way, only owner/admin can **delete** a team or change its visibility to invite-only after members have self-joined (to avoid surprise lockouts).

## 7. Team roles and project auto-add

| Capability | Lead | Member |
|-----------|:----:|:----:|
| Rename team, change icon/settings | ✅ | ❌ |
| Add/remove team members | ✅ | ✅ if team is `open` visibility (self-join), ❌ for adding others |
| Promote a member to lead | ✅ | ❌ |
| Create a project owned by this team | ✅ | ✅ if org allows members to create projects |
| Remove the project's owning-team link | ✅ | ❌ |

**Auto-add rule (opt-in, per team):** `team.autoAddMembersToProjects: boolean`. When true, adding someone to the team also adds them as a `contributor` on every project the team owns (and future ones, via the project-creation service). When false (default), team membership and project membership stay fully independent — being on the Backend team gets you the team's channel and visibility into the team's projects, not automatic edit access to every one of them. Set this per team, not globally: a "Backend" team of 15 people probably wants it off (not everyone touches every backend project); a 3-person "Design" team probably wants it on.

## 8. Inviting people to the organization

This extends the project-level invite flow in [19 §3](19-project-settings-and-management.md#3-inviting-members-full-flow) up one level. The two flows share the same `invitations` collection (file 10) with `scope: 'organization'` instead of `'project'`, and the same accept/expiry/token mechanics — only the target and the post-accept step differ.

### 8.1 Two invite surfaces

| Method | Where | Notes |
|--------|-------|-------|
| **Email invite** | Org > Members > Invite | One or more emails, pick an org role, **optionally pick one or more teams to add them to on acceptance** |
| **Invite link** | Org > Members > Invite link | Fixed role, `maxUses`, expiry; optionally pre-selects a team (a "join the Frontend team" link you drop in a group chat) |
| **Invite an existing Klyro user by @username** | Same modal, a second tab | Search by username/email across Klyron users (not just typed emails); if found, this skips the email step and sends an in-app notification + invite instead of an email |

### 8.2 Inviting an existing Klyro user vs a brand-new person

```mermaid
flowchart TD
  A["Admin: Invite people"] --> B["Type an email or search @username"]
  B --> C{"Matches an existing Klyro account?"}
  C -- Yes --> D["Show their profile card (name, avatar, existing mutual orgs if any)"]
  C -- No --> E["Treat as a plain email invite"]
  D --> F["Pick org role + optional team(s)"]
  E --> F
  F --> G[Send]
  G --> H{"Recipient type"}
  H -- "Existing user" --> I["In-app notification + email; clicking it shows an accept screen inside the app (already signed in)"]
  H -- "New person" --> J["Email with a signup+accept link; they create an account, then land on the same accept screen"]
  I & J --> K["Accept: transaction creates organizationMember, plus teamMember rows for each pre-selected team"]
  K --> L["Notify inviter and each team's leads"]
```

### 8.3 What acceptance creates (single transaction)
1. `organizationMembers` row (role from the invite).
2. One `teamMembers` row per team that was pre-selected on the invite (role `member`).
3. Increment `organizations.counters.members` and each affected `teams.counters.members`.
4. Activity events at both the org and each team level.
5. If `autoAddMembersToProjects` is on for any of those teams, run the same project-auto-add step as §7.

### 8.4 Domain auto-join (optional, off by default)
If `organization.settings.autoJoinByDomain` is on and `allowedEmailDomains` is set, anyone signing up (or logging in) with a matching verified email is offered "Join [Org]" without needing an explicit invite — useful for a company that wants every `@company.com` signup to land in one org. Still requires the person to click "Join," never silently auto-adds someone.

## 9. Adding an existing org member to a specific team

Two directions, same underlying action:

### 9.1 From the Teams page ("push")
An admin or team lead opens the team, clicks **Add members**, searches across existing **organization members** (not the whole platform — you can only add people already in the org), multi-selects, sets role (member/lead), confirms.

### 9.2 From the Members page ("pull")
Org admin opens the org-wide Members list, selects one or more people, **Assign to team(s)** — a multi-select of every team in the org, useful right after a bulk invite when you want to sort 8 new people into 3 teams in one pass.

```mermaid
flowchart TD
  A["Org > Members"] --> B["Select members (checkboxes)"]
  B --> C["Assign to team(s)"]
  C --> D["Pick one or more teams from a searchable list"]
  D --> E["Confirm"]
  E --> F["Transaction: teamMembers insert per (member x team), skip pairs that already exist"]
  F --> G["Each team's counters.members updated; activity logged per team"]
```

### 9.3 Self-serve joining (open teams)
If a team's `visibility = 'open'`, any org member sees a **Join** button on that team's page without needing an admin — same idea as a public Slack channel. Invite-only teams show **Request to join** instead, which notifies the team's leads for approval (identical shape to the project join-request flow in file 12 §4, one level up).

### 9.4 Removing someone from a team (not the org)
Lead or admin action. Prompts: reassign their open tasks on the team's projects (if `autoAddMembersToProjects` was on and they had project access through the team, that project access is revoked at the same time, unless they were also added as a project member independently — independent project membership is never silently removed by a team change). They keep org membership and access to any other teams/projects they're on.

### 9.5 Removing someone from the organization entirely
Bigger action, admin/owner only. Cascades: removed from every team (all `teamMembers` rows deleted), removed from every project they were a member of, active timer stopped, sockets disconnected, historical activity/comments keep their name attributed. This mirrors file 11 §7's project-removal flow, scaled up to every team and project in the org at once — show the admin a summary ("This will remove them from 3 teams and 7 projects") before confirming.

## 10. How projects pick up a team

```mermaid
flowchart TD
  A["New project"] --> B["Basics: name, key, description, template ( file 19 §2 )"]
  B --> C["Owning team: pick one team, or 'No team (org-wide)'"]
  C --> D{"Team has autoAddMembersToProjects on?"}
  D -- Yes --> E["Team's members added as project contributors automatically"]
  D -- No --> F["Project starts with just the creator; invite members manually ( file 19 §3 )"]
  E & F --> G["Optional: add contributing teams for cross-team projects (e.g. Frontend project that Design also needs visibility into)"]
  G --> H["Continue normal project setup"]
```

`ownerTeamId` drives: which team's page the project shows up on, which team's default project visibility it inherits, and who the project's activity shows up for at the team level. `contributingTeamIds` is purely additive visibility for teams beyond the owner — it does not grant edit rights by itself, only that the team's members can see the project exists and its public-within-org fields (mirrors the read-only "workspace members can see all visible projects" behavior from file 11 §4, scoped to the listed teams instead of the whole org when a project isn't org-wide).

## 11. Settings pages, mapped out

```
Organization settings (org owner/admin)
├─ General         name, slug, logo, size/industry
├─ Members         list, roles, invite, remove, bulk assign to team
├─ Teams           list, create, archive
├─ Billing         plan, usage, invoices
├─ Security        SSO (V3 per file 06), allowed domains, 2FA requirement
└─ Danger zone      transfer ownership, delete organization

Team settings (team lead, or org admin)
├─ General         name, icon, color, description, visibility
├─ Members         list, roles (lead/member), add/remove
├─ Projects        which projects this team owns, autoAddMembersToProjects toggle
└─ Danger zone      archive, delete

Project settings   -> unchanged, see file 19
```

## 12. Edge cases

| Situation | Behavior |
|-----------|----------|
| Org has zero teams | Fully supported. Projects just have `ownerTeamId: null`; Teams page shows an empty state with "Create a team" |
| Someone invited to a team but not yet an org member | Not possible directly — inviting to a team first creates/accepts the org invite, then adds the team membership, per §8.3 |
| Deleting a team that owns active projects | Blocked; prompt to reassign each project's `ownerTeamId` to another team or `null`, or archive the projects first |
| Person on 5 teams switches org | Their team memberships are per-org, so switching to a different org shows that org's teams only; no cross-org bleed |
| Two teams with the same name in different orgs | Fine — `slug` uniqueness is scoped per organization, not global |
| Last lead of a team leaves | Team keeps functioning with no lead; any admin can promote a new lead. Unlike org "owner," a team is not required to always have a lead |
| Guest role at the org level | Guests never appear in "Add to team" search results by default (`organization.settings` can flip this for orgs that want guests on teams) |
| Org owner leaves without transferring | Blocked client- and server-side, same guard as file 11 §7 |
| Bulk-assigning 50 members to a team that's `invite_only` | Admin/owner bulk action bypasses the join-request flow (§9.3 approval is only for self-serve requests, not admin-initiated adds) |

## 13. API additions

| Method | Route |
|--------|-------|
| GET/POST | `/api/v1/organizations` |
| GET/PATCH/DELETE | `/api/v1/organizations/:id` |
| POST | `/api/v1/organizations/:id/transfer-ownership` |
| GET/PATCH/DELETE | `/api/v1/organizations/:id/members/:userId` |
| POST | `/api/v1/organizations/:id/members/assign-teams` (bulk) |
| GET/POST/DELETE | `/api/v1/organizations/:id/invitations` · `POST /invitations/:token/accept` |
| GET/POST | `/api/v1/organizations/:id/teams` |
| GET/PATCH/DELETE | `/api/v1/teams/:id` |
| POST/DELETE | `/api/v1/teams/:id/members` |
| POST | `/api/v1/teams/:id/join` · `/request-join` · `/join-requests/:reqId/approve` |
| GET | `/api/v1/teams/:id/projects` |
| PATCH | `/api/v1/projects/:id/team` (`{ ownerTeamId, contributingTeamIds }`) |

All routes follow the same policy-check, rate-limit, and error-shape conventions as [21 — API Reference](21-api-reference.md).

## 14. Realtime and activity

- New rooms: `org:{id}` (org-wide activity/notifications) and `team:{id}` (team channel + team activity), alongside the existing `project:{id}` room from file 08.
- Switching organizations leaves the previous `org:{id}` room and every `team:{id}`/`project:{id}` room scoped to it; joins the new org's rooms as pages are visited (lazy join, not all-at-once, to avoid subscribing to teams the user never opens).
- Org-level activity feed (new members, new teams, projects created) is separate from each team's own activity — a team page shows only its own; the org Home can optionally show a merged view for admins.
