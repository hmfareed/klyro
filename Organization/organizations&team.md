# Klyro Organization & Teams — Full Product Documentation

## 1. Purpose

Klyro should use a **two-level organizational structure**:

```text
Klyro
└── Organization
    ├── Members
    ├── Teams
    │   ├── Frontend
    │   ├── Backend
    │   ├── Design
    │   ├── QA
    │   └── DevOps
    │
    ├── Projects
    ├── Tasks
    ├── Roadmaps
    ├── Meetings
    ├── Chat
    ├── Files
    ├── Repositories
    ├── Deployments
    └── Settings
```

The fundamental distinction is:

> **Organization = the company/workspace and top-level security boundary.**  
> **Team = a group of people inside the organization working around a discipline, function, or area of responsibility.**

Teams should not become separate copies of Projects, Tasks, Meetings, Files, or Chat. They are a **relationship layer** connecting people to the work.

---

# 2. Klyro's Organizational Model

## 2.1 Organization

An organization represents the overall entity using Klyro.

Examples:

```text
Klyro Inc.
Hanara Schools
Acme Technologies
Mohammed's Agency
```

An organization owns:

- members
- teams
- projects
- tasks
- roadmaps
- meetings
- files
- chat
- repositories/integrations
- deployments
- organization settings
- security policies
- billing
- integrations

Example:

```text
Klyro Inc.
│
├── 24 Members
│
├── Frontend Team
├── Backend Team
├── Product Team
├── Design Team
├── QA Team
└── DevOps Team
```

---

# 3. Organization Members

Every user who works inside an organization has an organization membership.

```text
User
  ↓
Organization Membership
  ↓
Organization
```

Organization roles:

```text
Owner
Admin
Member
Guest
```

### Owner

Can:

- manage organization
- manage organization members
- manage organization admins
- manage teams
- manage billing
- manage security
- manage organization settings
- transfer ownership
- delete organization

### Admin

Can:

- manage members
- create/manage teams
- manage organization resources according to permissions
- manage settings available to admins

Cannot:

- transfer organization ownership unless explicitly permitted
- delete the organization

### Member

Can:

- access organization resources they have permission to access
- join teams
- participate in projects
- create/complete assigned work
- participate in meetings/chat

### Guest

Restricted organization access.

Useful for:

- clients
- contractors
- external collaborators
- temporary users

---

# 4. Teams

Teams are groups of organization members.

Example:

```text
Klyro Inc.
│
├── Frontend Team
│   ├── Mohammed
│   ├── Sarah
│   └── David
│
├── Backend Team
│   ├── John
│   ├── Michael
│   └── Daniel
│
└── Design Team
    ├── Ama
    └── Lisa
```

A user can belong to **multiple teams**.

Example:

```text
Mohammed

Organization:
Klyro Inc.

Teams:
├── Frontend
└── Developer Experience
```

This is important because real organizations often have people working across functional groups.

---

# 5. Team Responsibilities

Teams should answer:

- Who is working in this area?
- What projects does this team work on?
- What tasks belong to the team?
- What meetings are associated with the team?
- What roadmap items involve the team?
- What files are associated with the team?
- What conversations are happening?
- What activity has happened?

Teams should **not own duplicate copies** of these resources.

Instead:

```text
Team
 ↓
Relationship
 ↓
Existing Klyro Resources
```

For example:

```text
Frontend Team
   │
   ├── Project A
   ├── Project B
   ├── Tasks
   ├── Meetings
   ├── Roadmap items
   ├── Chat channels
   └── Files
```

---

# 6. Team Roles

Each team has its own role system.

```text
Owner
Admin
Member
```

## Team Owner

Can:

- edit team
- delete team
- invite members
- remove members
- change team roles
- transfer team ownership
- manage team settings
- manage team invitation links
- manage team permissions

## Team Admin

Can:

- invite members
- remove ordinary members
- manage ordinary member roles
- edit team information
- manage team collaboration

Cannot:

- delete team
- transfer ownership
- remove the owner

## Team Member

Can:

- view team
- participate in team projects
- participate in team tasks
- access permitted team resources
- participate in chat
- attend meetings
- upload/access permitted files

Cannot manage team membership/security.

---

# 7. Team Directory

Route:

```text
/workspace/teams
```

Page:

```text
Teams

Organize people around the work they do.

[+ Create Team]
```

Search:

```text
Search teams or members...
```

Filters:

```text
All Teams
My Teams
Teams I Manage
Recently Viewed
```

Team cards display:

```text
Frontend Team
Frontend engineering and UI development

12 members
8 projects

[member avatars]
```

Additional information can include:

- team icon
- team description
- number of members
- number of projects
- recent activity
- team visibility

---

# 8. Creating a Team

Click:

**+ Create Team**

Modal:

```text
Create Team

Team Name
[ Frontend Team ]

Description
[ Frontend engineering and UI development ]

Team Icon
[ ○ ]

Visibility
○ Organization
○ Private

[Cancel] [Create Team]
```

## Validation

Team name:

- required
- minimum 2 characters
- maximum 80 characters
- trim whitespace
- collapse repeated spaces
- preferably unique within organization

Description:

- optional
- maximum 500 characters

Icon:

- preset icons initially
- custom icon can be added later

---

# 9. Team Visibility

Two initial options:

### Organization

All organization members can discover the team.

They cannot necessarily access every team resource unless permission allows it.

### Private

Only:

- team members
- organization users explicitly granted access
- authorized admins

can discover/access the team.

This distinction must be enforced on the server.

---

# 10. Team Page

Route:

```text
/workspace/teams/[teamId]
```

Header:

```text
[Icon]

Frontend Team
Frontend engineering and UI development

12 Members · 8 Projects

[+ Invite Members]
[Share Join Link]
[...]
```

Navigation:

```text
Overview
Members
Projects
Tasks
Roadmap
Meetings
Chat
Files
Activity
Settings
```

---

# 11. Team Overview

The Overview page should provide a summary.

```text
Frontend Team

Team Overview
```

Sections:

### Team Information

- description
- visibility
- owner
- creation date

### Members

Preview:

```text
12 members

[avatars...]

View all →
```

### Active Projects

```text
Klyro Web
Mobile App
Dashboard Redesign
```

### Current Work

Tasks:

```text
Implement authentication
Build dashboard navigation
Fix mobile sidebar
```

### Upcoming Meetings

```text
Frontend Standup
Monday 10:00

Architecture Review
Wednesday 14:00
```

### Recent Activity

```text
Sarah completed "Build login UI"
Mohammed added Frontend Team to Klyro Web
David joined the team
```

---

# 12. Team Members Page

Route:

```text
/workspace/teams/[teamId]/members
```

Header:

```text
Members

12 members

[Search members...] [Invite Members]
```

Member row:

```text
Avatar
Mohammed Fareed
@mohfareed

Team Owner

Projects: 4
Tasks: 8

[...]
```

Other actions:

```text
Change Role
Remove from Team
View Profile
View Work
```

---

# 13. Team Invitation System

This is one of the most important parts of the system.

Klyro should support **three ways to join a team**:

```text
Direct In-App Invitation
        +
Shareable Join Link
        +
Request-to-Join Link
```

---

# 14. Direct In-App Invitation

A Team Owner/Admin clicks:

**Invite Members**

Modal:

```text
Invite to Frontend Team

Search people by name, username or email

[ Search... ]

Mohammed Fareed
@mohfareed
Already in organization

[Invite]

Sarah Mensah
@sarahmensah
Already in organization

[Invite]
```

The search should search organization members.

This means a Team Admin doesn't need to know someone's email.

They can simply type:

```text
Mohammed
```

and find:

```text
Mohammed Fareed
@mohfareed
```

---

# 15. Sending an In-App Invitation

When the inviter clicks **Invite**:

Klyro creates:

```text
TeamInvitation
```

The recipient gets an in-app notification:

```text
You have a new invitation

Mohammed Fareed invited you to join

Frontend Team
Klyro Inc.

[View Invitation]
```

Notification center:

```text
Notifications

Team Invitations

Mohammed Fareed invited you to join
Frontend Team

[Accept] [Decline]
```

---

# 16. Invitation Detail Page

Clicking the invitation opens:

```text
Join Frontend Team

Klyro Inc.

Frontend Team
12 members

Frontend engineering and UI development

Invited by
Mohammed Fareed
@mohfareed

Your role:
Member

[Decline] [Accept & Join]
```

---

# 17. Accepting the Invitation

When the user clicks:

**Accept & Join**

Backend:

```text
Validate invitation
        ↓
Validate user
        ↓
Validate organization membership
        ↓
Validate invitation status
        ↓
Create TeamMember
        ↓
Mark invitation accepted
        ↓
Create ActivityEvent
        ↓
Create notification
        ↓
Open Team
```

Result:

```text
User
 ↓
Organization Member
 ↓
Frontend Team Member
```

---

# 18. Invitation States

Every invitation should have a lifecycle.

```text
PENDING
   ↓
ACCEPTED
```

or:

```text
PENDING
   ↓
DECLINED
```

or:

```text
PENDING
   ↓
REVOKED
```

or:

```text
PENDING
   ↓
EXPIRED
```

Never allow an invitation to be accepted twice.

---

# 19. Invitation Expiration

Recommended default:

```text
7 days
```

The team admin can resend.

Resending should create a new secure invitation rather than reusing an old token.

---

# 20. Shareable Team Join Link

The Team page should have:

**Share Join Link**

Example UI:

```text
Invite Members

Direct Invitation
Search organization members

────────────── OR ──────────────

Team Join Link

Anyone with this link can join the team.

[Copy Link]

[Regenerate Link]
[Disable Link]
```

The actual URL should contain a cryptographically secure random token.

Do not expose internal team IDs as the security mechanism.

---

# 21. Existing Klyro Account + Join Link

Suppose Sarah receives:

```text
klyro.com/join/team/secure-token
```

She opens it while logged in.

Klyro shows:

```text
Join Frontend Team

Klyro Inc.

Frontend Team
18 members

You are signed in as:

Sarah Mensah
@sarahmensah

[Cancel] [Join Team]
```

Clicking:

**Join Team**

creates the team membership.

---

# 22. Non-Klyro User + Join Link

If the visitor isn't authenticated:

```text
You've been invited to join

Frontend Team
Klyro Inc.

Create a Klyro account or sign in to continue.

[Create Account]
[Sign In]
```

After authentication:

```text
Join Frontend Team

You are signed in as:
Sarah Mensah
@sarahmensah

[Join Team]
```

After joining, redirect to:

```text
/workspace/teams/[teamId]
```

---

# 23. Direct Join vs Request to Join

I recommend supporting two link modes.

## Direct Join

```text
Anyone with the link
        ↓
Authenticated Klyro user
        ↓
Join Team
```

No approval required.

Useful for trusted teams.

## Request to Join

```text
Anyone with the link
        ↓
Request membership
        ↓
Team Admin receives notification
        ↓
Approve / Reject
```

Useful for larger or private organizations.

---

# 24. Join Link Settings

Team Settings:

```text
Team Invitations

Join Links

Direct Join
Anyone with the link can join.

Request to Join
People must be approved by a team administrator.

Expiration
○ Never
○ 7 days
○ 30 days

[Create Link]
```

Admin can:

```text
Copy Link
Regenerate Link
Disable Link
Change Join Mode
```

Regenerating invalidates the previous link.

---

# 25. External Team Invitation

A team may want to invite someone who isn't yet part of the organization.

For example:

```text
Invite External Member
```

Enter:

```text
someone@example.com
```

Klyro sends an invitation.

After they create/sign into their Klyro account:

```text
Join Klyro Inc.

You've been invited to:

Frontend Team
```

Accepting creates:

```text
Organization Membership
+
Team Membership
```

This gives Klyro a smooth company onboarding flow.

---

# 26. Organization Invitation vs Team Invitation

These must remain separate concepts.

### Organization invitation

```text
Join Klyro Inc.
```

Creates:

```text
OrganizationMember
```

### Team invitation

```text
Join Frontend Team
```

Creates:

```text
TeamMember
```

A team invitation for an existing organization member only creates:

```text
TeamMember
```

An external invitation may create both:

```text
OrganizationMember
+
TeamMember
```

---

# 27. Team Projects

Teams should connect to the existing Klyro project system.

Example:

```text
Frontend Team
│
├── Klyro Dashboard
├── Mobile Application
└── Authentication
```

A project can belong to:

- one team
- multiple teams
- no team

For cross-functional projects:

```text
Klyro Authentication

Teams:
✓ Frontend
✓ Backend
✓ Security
```

---

# 28. Project-Team Relationship

Use:

```text
ProjectTeam
```

rather than putting a single `teamId` directly on every project.

```ts
ProjectTeam {
  projectId
  teamId
  role
  createdAt
}
```

Possible project-team roles:

```text
Owner
Contributor
Observer
```

This supports cross-team projects.

---

# 29. Team Tasks

The Team Tasks page uses the existing Klyro task system.

Filters:

```text
All Tasks
My Tasks
Unassigned
In Progress
Blocked
Done
```

Tasks retain their existing fields:

```text
Task
├── Owner
├── Assignees
├── Collaborators
├── Status
├── Priority
├── Labels
├── Dependencies
├── Subtasks
├── Milestone
├── Project
└── Development Links
```

A team is simply another relationship/context.

---

# 30. Team Roadmap

The team roadmap consumes the existing Klyro Roadmap system.

It can display:

- milestones
- goals
- tasks
- releases
- projects
- dependencies
- dates
- team responsibilities

Example:

```text
Frontend Roadmap

Q4
│
├── Authentication
├── Dashboard
├── Mobile UI
└── Performance
```

---

# 31. Team Meetings

Meetings can optionally reference a team.

Example:

```text
Frontend Weekly Sync
Team: Frontend
Participants: 8
```

Meeting data remains in the central Meetings system.

The team simply filters/displays relevant meetings.

---

# 32. Team Chat

Teams can have channels.

Example:

```text
Frontend Team

Channels
├── #general
├── #frontend
├── #ui-review
└── #announcements
```

Team channels use the existing Klyro Chat system.

Do not build a completely separate team messaging engine.

---

# 33. Team Files

Files can be associated with teams.

Example:

```text
Frontend Team
└── Files
    ├── UI Guidelines
    ├── Architecture
    ├── Design Assets
    └── Documentation
```

Again, this references the existing Klyro Files system.

---

# 34. Team Activity

Route:

```text
/workspace/teams/[teamId]/activity
```

Examples:

```text
Mohammed joined the team
Sarah completed "Build login page"
David was added to the team
Frontend Team was added to Klyro Dashboard
New meeting scheduled
Roadmap updated
File uploaded
Team role changed
```

Activity event types:

```text
TEAM_CREATED
TEAM_UPDATED
TEAM_DELETED

TEAM_MEMBER_INVITED
TEAM_MEMBER_JOINED
TEAM_MEMBER_REMOVED
TEAM_MEMBER_ROLE_CHANGED
TEAM_OWNERSHIP_TRANSFERRED

TEAM_PROJECT_ADDED
TEAM_PROJECT_REMOVED

TEAM_SETTINGS_UPDATED
TEAM_JOIN_REQUEST_CREATED
TEAM_JOIN_REQUEST_APPROVED
TEAM_JOIN_REQUEST_REJECTED
```

---

# 35. Team Settings

Route:

```text
/workspace/teams/[teamId]/settings
```

Sections:

```text
General
Members
Permissions
Invitations
Notifications
Danger Zone
```

## General

```text
Team Name
Description
Icon
Visibility
```

## Members

Manage:

- members
- roles
- invitations
- ownership

## Permissions

Configure:

- who can invite
- who can create channels
- who can create join links
- whether members can request access

## Invitations

Manage:

- pending invitations
- join links
- expiration
- request-to-join

## Notifications

Configure:

- team activity
- invitations
- mentions
- project events
- task events

---

# 36. Ownership Transfer

Only the current Team Owner can transfer ownership.

Flow:

```text
Team Settings
    ↓
Transfer Ownership
    ↓
Select Member
    ↓
Confirmation
    ↓
Re-authentication
    ↓
New Owner
    ↓
Previous Owner → Admin
```

The previous owner should not remain Owner.

---

# 37. Removing Team Members

Admin:

```text
Remove from Frontend Team
```

Confirmation:

```text
Remove Sarah from Frontend Team?

This will remove her team membership.

Her:
• organization account
• projects
• tasks
• comments
• files

will not be deleted.

[Cancel] [Remove]
```

Removing team membership should not delete the user or their organization account.

Existing task assignments should remain unless the project's permission model requires reassignment.

---

# 38. Deleting a Team

Only the Team Owner can delete.

Confirmation:

```text
Delete Frontend Team

This permanently removes the team.

Projects, tasks, meetings and files will not be deleted.

Type:

DELETE FRONTEND TEAM

[Cancel] [Delete Team]
```

Team deletion should:

- remove team membership
- invalidate invitations
- disable join links
- remove team-specific channels/configuration according to retention policy
- preserve projects
- preserve tasks
- preserve meetings
- preserve files
- preserve organization members

---

# 39. Database Architecture

The organization layer becomes:

```text
organizations
organization_members
organization_invitations

teams
team_members
team_invitations
team_join_links

project_teams
team_channels
team_activity
```

## Organization

```ts
Organization {
  id
  name
  slug
  logo
  description

  createdBy

  createdAt
  updatedAt
  deletedAt
}
```

## OrganizationMember

```ts
OrganizationMember {
  id
  organizationId
  userId
  role

  joinedAt
  createdAt
  updatedAt
}
```

Unique:

```text
(organizationId, userId)
```

---

# 40. Team Model

```ts
Team {
  id
  organizationId

  name
  slug
  description
  icon
  visibility

  createdBy

  createdAt
  updatedAt
  deletedAt
}
```

Unique:

```text
(organizationId, slug)
```

---

# 41. Team Member Model

```ts
TeamMember {
  id
  teamId
  userId

  role

  joinedAt
  createdAt
  updatedAt
}
```

Unique:

```text
(teamId, userId)
```

---

# 42. Team Invitation Model

```ts
TeamInvitation {
  id

  teamId
  organizationId

  invitedUserId?
  email?

  tokenHash?

  type
  role

  invitedBy

  expiresAt

  acceptedAt?
  declinedAt?
  revokedAt?

  createdAt
}
```

Type:

```ts
type TeamInvitationType =
  | "DIRECT"
  | "LINK"
  | "REQUEST";
```

---

# 43. Team Join Link Model

I would separate reusable join links from individual invitations.

```ts
TeamJoinLink {
  id

  teamId
  organizationId

  tokenHash

  mode
  role

  expiresAt?

  createdBy
  disabledAt?

  createdAt
  updatedAt
}
```

Mode:

```ts
type TeamJoinMode =
  | "DIRECT"
  | "REQUEST";
```

This allows a team to have a reusable link without treating every visitor as an individual invitation.

---

# 44. Project-Team Model

```ts
ProjectTeam {
  projectId
  teamId

  role

  createdAt
}
```

Unique:

```text
(projectId, teamId)
```

---

# 45. Team Channel Model

```ts
TeamChannel {
  id
  teamId
  organizationId

  name
  description
  type

  createdBy

  createdAt
  updatedAt
}
```

Types:

```text
PUBLIC
PRIVATE
ANNOUNCEMENT
```

---

# 46. API Architecture

## Organizations

```text
GET    /api/v1/organizations
POST   /api/v1/organizations

GET    /api/v1/organizations/:organizationId
PATCH  /api/v1/organizations/:organizationId
DELETE /api/v1/organizations/:organizationId

GET    /api/v1/organizations/:organizationId/members
POST   /api/v1/organizations/:organizationId/members/invite
```

## Teams

```text
GET    /api/v1/organizations/:organizationId/teams
POST   /api/v1/organizations/:organizationId/teams

GET    /api/v1/teams/:teamId
PATCH  /api/v1/teams/:teamId
DELETE /api/v1/teams/:teamId
```

## Members

```text
GET    /api/v1/teams/:teamId/members

POST   /api/v1/teams/:teamId/members/invite

PATCH  /api/v1/teams/:teamId/members/:userId

DELETE /api/v1/teams/:teamId/members/:userId
```

## Invitations

```text
GET  /api/v1/team-invitations
POST /api/v1/team-invitations/:invitationId/accept
POST /api/v1/team-invitations/:invitationId/decline
POST /api/v1/team-invitations/:invitationId/revoke
```

## Join Links

```text
GET    /api/v1/teams/:teamId/join-links
POST   /api/v1/teams/:teamId/join-links

POST   /api/v1/team-join-links/:token/join
POST   /api/v1/team-join-links/:id/regenerate
POST   /api/v1/team-join-links/:id/disable
```

## Team resources

```text
GET /api/v1/teams/:teamId/projects
GET /api/v1/teams/:teamId/tasks
GET /api/v1/teams/:teamId/roadmap
GET /api/v1/teams/:teamId/meetings
GET /api/v1/teams/:teamId/files
GET /api/v1/teams/:teamId/activity
```

---

# 47. Authorization Architecture

Every request must go through:

```text
Authentication
      ↓
Organization Membership
      ↓
Team Membership / Team Access
      ↓
Role Authorization
      ↓
Resource Authorization
      ↓
Action
```

Example:

```text
PATCH /api/v1/teams/123
```

Server checks:

```text
Is user authenticated?
        ↓
Does team exist?
        ↓
Does team belong to organization?
        ↓
Is user organization member?
        ↓
Is user Team Owner/Admin?
        ↓
Validate request
        ↓
Update
```

Never rely on the frontend to enforce permissions.

---

# 48. Security Rules

Team invitations are security-sensitive.

### Invitation tokens

Never store raw tokens.

Instead:

```text
Secure random token
        ↓
Hash
        ↓
Store hash
```

The actual token only appears in:

- secure invitation URL
- invitation delivery

### Never log:

- raw invitation tokens
- password reset tokens
- authentication secrets
- session tokens

---

# 49. Join Link Security

Join links should have:

- cryptographically random tokens
- hashed database storage
- expiration support
- revocation
- regeneration
- rate limiting
- abuse protection

For private teams, request-to-join is preferable where appropriate.

---

# 50. Cross-Organization Isolation

A user belonging to:

```text
Organization A
```

must not be able to access:

```text
Organization B
```

by changing:

```text
organizationId
teamId
projectId
```

in a request.

Every resource lookup must be scoped to the authenticated organization.

---

# 51. Notifications

Add team-specific notification events:

```text
TEAM_INVITATION
TEAM_MEMBER_JOINED
TEAM_MEMBER_REMOVED
TEAM_ROLE_CHANGED

TEAM_JOIN_REQUEST
TEAM_JOIN_REQUEST_APPROVED
TEAM_JOIN_REQUEST_REJECTED

TEAM_PROJECT_ADDED
TEAM_MEETING_CREATED
TEAM_MENTION
```

Notification channels:

```text
In-app
Email
Slack
Teams
Push later
```

---

# 52. Team Join Request Flow

For request-based links:

```text
User opens link
       ↓
Authenticate
       ↓
Request to join
       ↓
Team Admin notification
       ↓
Admin opens request
       ↓
Approve / Reject
```

Admin UI:

```text
Join Requests

Sarah Mensah
@sarahmensah

Requested to join Frontend Team

[Reject] [Approve]
```

Approve:

```text
Request
 ↓
TeamMember created
 ↓
Request marked approved
 ↓
User notified
 ↓
Activity event created
```

---

# 53. Activity and Audit Trail

Team actions should generate activity events.

Examples:

```text
TEAM_CREATED
TEAM_UPDATED
TEAM_DELETED

TEAM_MEMBER_INVITED
TEAM_MEMBER_JOINED
TEAM_MEMBER_REMOVED

TEAM_MEMBER_ROLE_CHANGED
TEAM_OWNERSHIP_TRANSFERRED

TEAM_JOIN_LINK_CREATED
TEAM_JOIN_LINK_DISABLED
TEAM_JOIN_LINK_REGENERATED

TEAM_JOIN_REQUEST_CREATED
TEAM_JOIN_REQUEST_APPROVED
TEAM_JOIN_REQUEST_REJECTED

TEAM_PROJECT_ADDED
TEAM_PROJECT_REMOVED
```

For security-sensitive actions, also create audit logs.

---

# 54. Search

Klyro's universal search should include:

```text
Organizations
Teams
People
Projects
Tasks
Meetings
Files
Messages
Repositories
Pull Requests
Issues
Deployments
```

Search must respect permissions.

A user must never discover a private team's existence through search if they are not authorized to see it.

---

# 55. AI Integration

The Klyro AI Assistant should understand the organization/team relationship.

For example:

```text
"What is the Frontend team currently working on?"
```

AI can retrieve:

```text
Frontend Team
 ├── Projects
 ├── Tasks
 ├── Roadmap
 ├── Meetings
 ├── Files
 └── Activity
```

But AI must only retrieve information the requesting user is authorized to access.

---

# 56. Team + Project Relationship

This is where the architecture becomes particularly powerful.

Example:

```text
Organization
│
├── Frontend Team
├── Backend Team
├── Design Team
└── QA Team
        │
        ▼
Project: Klyro Authentication
        │
        ├── Frontend Team
        ├── Backend Team
        ├── Design Team
        └── QA Team
```

Then:

```text
Project
│
├── Tasks
│   ├── Frontend tasks
│   ├── Backend tasks
│   ├── Design tasks
│   └── QA tasks
│
├── Meetings
├── Roadmap
├── Files
├── Repository
├── Pull Requests
└── Deployments
```

This is exactly the kind of relationship graph Klyro is intended to provide.

---

# 57. Team UI Components

Recommended structure:

```text
components/
└── teams/
    ├── teams-page.tsx
    ├── teams-header.tsx
    ├── teams-search.tsx
    ├── teams-filter.tsx
    ├── team-card.tsx
    ├── create-team-dialog.tsx
    │
    ├── team-header.tsx
    ├── team-navigation.tsx
    ├── team-overview.tsx
    │
    ├── team-members.tsx
    ├── team-member-row.tsx
    ├── invite-members-dialog.tsx
    ├── invitation-card.tsx
    ├── join-request-card.tsx
    │
    ├── team-projects.tsx
    ├── team-tasks.tsx
    ├── team-roadmap.tsx
    ├── team-meetings.tsx
    ├── team-chat.tsx
    ├── team-files.tsx
    ├── team-activity.tsx
    │
    ├── team-settings.tsx
    ├── team-invitation-settings.tsx
    ├── team-join-link-dialog.tsx
    ├── team-permissions.tsx
    ├── member-role-menu.tsx
    ├── remove-member-dialog.tsx
    ├── transfer-ownership-dialog.tsx
    └── delete-team-dialog.tsx
```

---

# 58. Backend Architecture

```text
packages/core/
│
├── organizations/
│   ├── organizationService.ts
│   ├── organizationMemberService.ts
│   ├── organizationAuthorization.ts
│   └── organizationInvitationService.ts
│
└── teams/
    ├── teamService.ts
    ├── teamMemberService.ts
    ├── teamInvitationService.ts
    ├── teamJoinLinkService.ts
    ├── teamAuthorization.ts
    ├── teamActivityService.ts
    └── teamNotificationService.ts
```

Do **not** create:

```text
TeamTaskService
TeamMeetingService
TeamFileService
TeamRoadmapEngine
```

Those resources already belong to Klyro's core systems.

Teams only establish relationships.

---

# 59. Organization Settings

The organization should eventually contain:

```text
Organization Settings

General
Members
Teams
Roles & Permissions
Security
Authentication
Notifications
Integrations
Billing
Audit Logs
API
Danger Zone
```

Teams should inherit organization policies where appropriate.

For example:

```text
Organization:
Only admins can create teams.
```

Then users cannot create arbitrary teams unless they have permission.

---

# 60. Organization → Team Creation Flow

Complete flow:

```text
Organization
      ↓
Teams
      ↓
Create Team
      ↓
Enter Name
      ↓
Description
      ↓
Icon
      ↓
Visibility
      ↓
Create
      ↓
Creator becomes Team Owner
      ↓
Team created
```

Then:

```text
Team Owner
      ↓
Invite Members
      ↓
Search organization users
      ↓
Send invitations
      ↓
Users receive notifications
      ↓
Accept
      ↓
Team membership created
```

---

# 61. Complete Team Join Flow

### Existing user

```text
Team Owner
    ↓
Invite Mohammed
    ↓
In-app notification
    ↓
Mohammed opens invitation
    ↓
Accept
    ↓
TeamMember created
    ↓
Frontend Team appears in Mohammed's Teams
```

### Join link

```text
Team Owner
    ↓
Create Join Link
    ↓
Copy
    ↓
Send to Mohammed
    ↓
Mohammed opens link
    ↓
Klyro authenticates him
    ↓
Join Team
    ↓
TeamMember created
```

### Request link

```text
Mohammed
    ↓
Open Team Link
    ↓
Request to Join
    ↓
Frontend Admin notified
    ↓
Admin approves
    ↓
TeamMember created
```

---

# 62. User's Team Switcher

Because users can belong to multiple teams, the Klyro navigation can eventually provide:

```text
Klyro Inc. ▾
```

Click:

```text
Organization

Klyro Inc.

Teams

Frontend
Backend
Design
QA

[View all teams]
```

The organization remains the primary context while teams become contextual filters.

---

# 63. Team Context in Klyro

When viewing:

```text
Frontend Team
```

Klyro can automatically filter:

- projects
- tasks
- roadmap
- meetings
- files
- chat
- activity

to the team's relevant resources.

Example:

```text
Frontend Team → Tasks
```

doesn't create a new task database.

It queries:

```text
Existing Tasks
+
Team relationships
```

---

# 64. Recommended MVP

### Organization

Build first:

- organization creation
- organization profile
- organization members
- organization roles
- organization switching
- organization settings

### Teams

Build:

- team directory
- create team
- team profile
- members
- roles
- direct invitations
- in-app notifications
- invitation acceptance
- remove member
- transfer ownership
- team deletion
- team activity
- projects
- tasks
- basic settings

### Join system

Also include:

- secure join links
- copy link
- regenerate link
- disable link
- direct join
- request-to-join
- join request approval

---

# 65. V2

Add:

- advanced team permissions
- team chat
- team channels
- team roadmap
- team meetings
- team files
- cross-team projects
- team notifications
- advanced search
- team templates
- presence
- richer activity
- team analytics

---

# 66. V3

Enterprise capabilities:

- custom roles
- SSO
- SCIM
- directory synchronization
- enterprise identity providers
- organization-level policies
- advanced audit logs
- team automation
- AI team assistant
- workload insights
- team analytics
- enterprise retention policies
- advanced governance

---

# 67. Final Architecture

The final relationship should be:

```text
                         KLYRO
                           │
                     ORGANIZATION
                           │
          ┌────────────────┼────────────────┐
          │                │                │
       MEMBERS           TEAMS           RESOURCES
                           │                │
          ┌────────────────┼───────┐        │
          │                │       │        │
      Frontend          Backend  Design      │
          │                │       │        │
          └────────────────┼───────┘        │
                           │                │
                           ▼                ▼
                       PROJECTS
                           │
          ┌────────────────┼────────────────┐
          │                │                │
        TASKS           ROADMAPS         MEETINGS
          │                │                │
          └────────────────┼────────────────┘
                           │
                    DEVELOPMENT
                           │
             ┌─────────────┼──────────────┐
             │             │              │
          GitHub         Vercel        Deployments
```

And the key relationship is:

```text
Organization
     │
     ├── User
     │
     ├── Team
     │     └── Users
     │
     └── Project
           ├── Teams
           ├── Users
           ├── Tasks
           ├── Roadmap
           ├── Meetings
           ├── Files
           ├── GitHub
           └── Deployments
```

## The core rule

**Organization owns the people and overall environment.**

**Teams organize those people.**

**Projects organize the work.**

**Tasks describe the work that needs to happen.**

**Roadmaps describe where the work is going.**

**Meetings, Chat and Files support collaboration.**

**GitHub, Vercel and other integrations represent the development infrastructure.**

That gives Klyro a clean hierarchy:

> **Organization → Teams → Projects → Work**

while still allowing the same person, project, or task to participate in multiple relationships.

This should replace the earlier Teams documentation as the **canonical Organization + Teams specification** for Klyro.