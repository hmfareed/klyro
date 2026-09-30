# People (Members, Teams, Invitations)

## Purpose
Manage who is in the organization, how they are grouped, and what they can access.

## Screens
1. **Members tab**: table with avatar, name, handle, email, role, teams, status (Active / Invited / Suspended), last active, joined date. Search, filter by role/team/status, bulk actions (change role, remove, resend invite).
2. **Teams tab**: list of teams with lead and member count; team page with members, assigned projects, workload.
3. **Invitations tab**: pending invites with email, role, invited by, expiry; resend, revoke, copy link.
4. **Member profile**: name, handle, role, teams, timezone, working hours, open tasks, recent activity, projects.

## Invite flow
1. Admin enters emails (paste many), picks org role, optional team(s) and space/project access.
2. System creates `invitation` (token hashed, 7-day expiry) and emits `member.invited`.
3. Invitee opens link, signs up or signs in, accepts, and becomes an Active membership.
4. Seat count updates; plan limits enforced with a clear upsell message.

Rules: domain allowlist per org (P1), SSO-only orgs invite via IdP, invite to a private space requires Space Admin.

## Status semantics (fixes the "9 vs 1" mismatch)
| Term | Meaning | Counted in "Team Members"? |
|---|---|---|
| Active | Accepted and can sign in | Yes |
| Invited | Not yet accepted | No, shown as "pending" |
| Suspended | Blocked, data retained | No |
| Removed | Membership ended, content reassigned | No |

## Offboarding
Removing a member prompts to reassign open tasks and owned projects/spaces. Their past comments remain attributed. Deprovision via SCIM does the same automatically.

## Teams
Used for assignment groups, mentions (`@design-team`), and granting access to spaces/projects. A user can be in many teams. Team lead receives team-level digests.

## Workload (P1)
Per-person open tasks, estimates, due dates on a timeline to spot overload; visible to leads and admins.

## Permissions
Owner/Admin manage members and roles; Members see directory; Guests see only people in shared projects. Privacy setting: hide email from non-admins.

## Events
`member.invited`, `member.joined`, `member.role_changed`, `member.removed`, `team.created`, `team.member_added`.
