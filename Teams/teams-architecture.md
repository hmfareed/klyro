# Klyro Teams — Full Product & Implementation Documentation

This specification defines the **Teams** section of Klyro from the UI and user flows through permissions, invitations, database structure, APIs, activity, notifications, search, security, and integration with Projects, Tasks, Meetings, Chat, Roadmaps, and AI.

The goal is to make Teams a **real workspace/team-management system**, not just a page showing profile cards.

---

# 1. What Teams means in Klyro

Klyro has two different concepts that must remain separate:

### Workspace

The overall organization/account environment.

Example:

```text
Klyro Inc.
├── Engineering
├── Design
├── Product
├── Marketing
└── QA
```

### Team

A functional group inside the workspace.

Examples:

```text
Engineering
Design
Product
Marketing
QA
```

A person can belong to:

- the workspace
- one team
- multiple teams
- projects without being part of a particular team
- meetings/channels without necessarily belonging to a team

Therefore:

```text
Workspace
   │
   ├── Members
   │
   ├── Teams
   │    ├── Engineering
   │    ├── Design
   │    └── Product
   │
   ├── Projects
   ├── Tasks
   ├── Meetings
   └── Chat
```

---

# 2. Core Teams philosophy

Klyro Teams should answer:

> **Who is working here, what team are they part of, what are they working on, and how can I collaborate with them?**

The Teams section should provide:

- team discovery
- team creation
- team membership
- invitations
- roles
- team projects
- team tasks
- team members
- team activity
- team chat
- team meetings
- team files
- team settings
- team analytics
- team permissions

---

# 3. Main Teams navigation

Inside the Klyro sidebar:

```text
COLLABORATE

Teams
Chat
Meetings
Files
```

Clicking:

```text
Teams
```

opens:

```text
/workspace/teams
```

---

# 4. Teams page

The main Teams page should be an actual workspace directory.

Recommended layout:

```text
┌─────────────────────────────────────────────────────────────┐
│ Teams                                      + Create Team    │
│ Organize people around the work they do.                    │
│                                                             │
│ [ Search teams or members... ] [ All teams ▼ ] [•••]       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│ MY TEAMS                                                    │
│                                                             │
│ ┌──────────────────────┐  ┌──────────────────────┐         │
│ │ Engineering          │  │ Product              │         │
│ │                     │  │                      │         │
│ │ Build & ship Klyro  │  │ Product strategy     │         │
│ │                      │  │                      │         │
│ │ 👤 👤 👤 +4          │  │ 👤 👤 👤 +2          │         │
│ │                      │  │                      │         │
│ │ 8 members            │  │ 5 members            │         │
│ │ 6 projects           │  │ 3 projects           │         │
│ └──────────────────────┘  └──────────────────────┘         │
│                                                             │
│ ┌──────────────────────┐  ┌──────────────────────┐         │
│ │ Design               │  │ QA                   │         │
│ │ ...                  │  │ ...                  │         │
│ └──────────────────────┘  └──────────────────────┘         │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│ OTHER WORKSPACE TEAMS                                       │
│                                                             │
│ Marketing                 4 members                         │
│ Operations                7 members                         │
└─────────────────────────────────────────────────────────────┘
```

---

# 5. Teams header

Header:

```text
Teams
Organize people around the work they do.
```

Right side:

```text
+ Create Team
```

Only users with appropriate permissions should see **Create Team**.

---

# 6. Teams search

Search field:

```text
Search teams or members...
```

Search should support:

### Teams

```text
Engineering
Frontend
Product
```

### Members

```text
Mohammed Fareed
John Doe
```

Search results can show:

```text
Teams
Engineering
Product

People
Mohammed Fareed
John Doe
```

Do not perform unrestricted client-side searching over the entire workspace dataset.

Search must respect workspace permissions.

---

# 7. Team filters

Filters:

```text
All Teams
My Teams
Teams I Manage
Recently Viewed
```

Optional later:

```text
Department
Team size
Activity
```

Don't add unnecessary filters to the initial implementation.

---

# 8. Team card

Each team card should show:

```text
Team icon
Team name
Description
Member avatars
Member count
Project count
Optional team status
```

Example:

```text
┌─────────────────────────────┐
│ ◈ Engineering               │
│                             │
│ Build and ship Klyro        │
│                             │
│ 👤 👤 👤 👤 +4              │
│                             │
│ 8 members     6 projects    │
└─────────────────────────────┘
```

Clicking the card opens:

```text
/workspace/teams/[teamId]
```

---

# 9. Team creation

Click:

```text
+ Create Team
```

Open a modal/drawer.

```text
Create Team

Team name
[ Engineering                         ]

Description
[ Build and maintain Klyro's platform ]

Team icon
[ ◈ ]

Team members
[ Search people... ]

Visibility
○ Workspace
○ Private

                    Cancel    Create Team
```

Do not add unnecessary setup fields.

---

# 10. Team creation fields

Required:

```text
name
```

Optional:

```text
description
icon
members
visibility
```

The creator automatically becomes:

```text
Team Owner
```

---

# 11. Team name rules

Recommended:

```text
Minimum: 2 characters
Maximum: 80 characters
```

Normalize:

- trim whitespace
- collapse repeated whitespace

Don't allow a team name containing only spaces.

Duplicate names should be allowed only if your product explicitly wants that behavior.

For a cleaner workspace, preferably enforce uniqueness:

```text
workspaceId + normalizedName
```

---

# 12. Team description

Maximum:

```text
500 characters
```

Support plain text initially.

Do not introduce rich text just for team descriptions.

---

# 13. Team visibility

Two initial options:

### Workspace

All workspace members can discover the team.

### Private

Only team members and authorized workspace admins can see it.

Important:

> Private team ≠ private workspace.

A workspace administrator may still have administrative access depending on the workspace's policy.

---

# 14. Team icon

Use the Klyro design language.

Options:

```text
Engineering → Code
Design → Palette
Product → Layers
Marketing → Megaphone
QA → Shield
```

Allow:

```text
preset icon
```

Don't make custom image upload necessary for the initial version.

---

# 15. Team creation flow

```text
Create Team
     ↓
Validate name
     ↓
Create team
     ↓
Create TeamMembership for creator
     ↓
Add selected members
     ↓
Create activity event
     ↓
Notify added members
     ↓
Open team page
```

---

# 16. Team page

The individual team page is the most important part.

Route:

```text
/workspace/teams/[teamId]
```

Recommended layout:

```text
┌──────────────────────────────────────────────────────────────┐
│ ← Teams                                                      │
│                                                              │
│ ◈ Engineering                         + Invite Members       │
│ Build and maintain Klyro              •••                    │
│                                                              │
│ 8 members · 6 projects                                      │
├──────────────────────────────────────────────────────────────┤
│ Overview | Members | Projects | Tasks | Meetings | Chat | ...│
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ Team overview                                                │
│                                                              │
│ ┌────────────────────┐ ┌────────────────────┐                │
│ │ Members            │ │ Active Projects    │                │
│ │ 8                  │ │ 6                  │                │
│ └────────────────────┘ └────────────────────┘                │
│                                                              │
│ Recent activity                                              │
│ ...                                                          │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

# 17. Team navigation

Use:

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

This connects Teams to the rest of Klyro.

---

# 18. Team Overview

Overview should summarize the team rather than duplicate every page.

Sections:

### Team information

```text
Engineering
Build and maintain Klyro
8 members
```

### Members

Show a small member preview:

```text
👤 👤 👤 👤
View all members →
```

### Active projects

```text
Klyro Web
Klyro Mobile
Infrastructure
```

### Current work

Show important active tasks:

```text
KLY-182 Setup PostgreSQL
KLY-190 Build authentication
KLY-204 Realtime collaboration
```

### Upcoming meetings

```text
Engineering Standup
Today · 10:00
```

### Recent activity

```text
Mohammed created KLY-204
Sarah joined Engineering
John completed API authentication
```

---

# 19. Team Members page

Route:

```text
/workspace/teams/[teamId]/members
```

Layout:

```text
Members                         + Invite Members

[ Search members... ]

┌──────────────────────────────────────────────────────────┐
│ Person             Role          Projects       Actions   │
├──────────────────────────────────────────────────────────┤
│ Avatar Mohammed    Owner         4              •••       │
│ Avatar Sarah       Admin         3              •••       │
│ Avatar John        Member        2              •••       │
│ Avatar David       Member        1              •••       │
└──────────────────────────────────────────────────────────┘
```

---

# 20. Member information

Each member should show:

- avatar
- display name
- username
- role
- team join date
- project count
- optional current status

Clicking a member opens their Klyro profile.

---

# 21. Team roles

Use:

```text
Owner
Admin
Member
```

### Owner

Can:

- edit team
- delete team
- invite members
- remove members
- change roles
- manage settings
- manage integrations
- manage team visibility

### Admin

Can:

- invite members
- manage ordinary members
- edit team details
- manage team projects
- manage team collaboration

Cannot:

- delete team
- transfer ownership
- remove owner

### Member

Can:

- view team
- participate in team projects
- collaborate
- attend meetings
- use team chat
- access permitted files

Cannot:

- manage team membership
- modify team security settings

---

# 22. Ownership transfer

Owner should have:

```text
Team Settings
→ Transfer Ownership
```

Flow:

```text
Transfer ownership
      ↓
Select member
      ↓
Confirm
      ↓
New owner created
      ↓
Previous owner becomes Admin
```

Require reauthentication for this operation.

---

# 23. Inviting members

Button:

```text
+ Invite Members
```

Modal:

```text
Invite people to Engineering

Email addresses
[ john@example.com                     ]

Role
[ Member ▼ ]

Message
[ Optional message... ]

              Cancel    Send Invitations
```

Support multiple emails.

Example:

```text
john@example.com
sarah@example.com
david@example.com
```

---

# 24. Invitation flow

```text
Owner/Admin
    ↓
Enter email
    ↓
Validate
    ↓
Create invitation
    ↓
Hash invitation token
    ↓
Store expiration
    ↓
Send email
    ↓
Recipient opens link
    ↓
Authenticate/create account
    ↓
Accept invitation
    ↓
Team membership created
    ↓
Invitation consumed
```

---

# 25. Existing workspace member invitation

If the person already belongs to the workspace:

```text
Invite to team
```

should not create a workspace invitation.

Instead:

```text
Workspace member
        ↓
Team invitation
        ↓
Team membership
```

---

# 26. External invitation

If the person isn't a workspace member:

```text
Team invitation
        ↓
Workspace membership
        ↓
Team membership
```

The exact behavior depends on whether your workspace policy permits external invitations.

---

# 27. Invitation expiration

Recommended:

```text
7 days
```

After expiration:

```text
Invitation expired
```

Allow authorized users to:

```text
Resend
Revoke
```

Resending should generate a new token.

---

# 28. Invitation security

Never put:

```text
userId
teamId
```

alone into an invitation URL as authentication.

Use a cryptographically random token.

Store only its hash.

Example:

```text
raw token
    ↓
SHA-256
    ↓
database
```

---

# 29. Remove member

Member menu:

```text
•••
Remove from team
```

Confirmation:

```text
Remove Sarah from Engineering?

Sarah will lose access to this team's resources.
Her workspace account will not be deleted.

[Cancel] [Remove]
```

Removing from a team must **not** delete:

- user
- workspace account
- their projects
- their tasks
- their comments

---

# 30. Removing a team member and assigned tasks

Important Klyro behavior:

If removed from a team:

```text
Existing tasks:
remain assigned to them
```

unless the project owner explicitly reassigns them.

The team membership relationship should not silently destroy task ownership.

However, if a project requires team membership to access a task, the user may lose access to the project.

This must be determined by project permissions.

---

# 31. Team projects

Team page:

```text
Projects
```

shows projects associated with the team.

Example:

```text
Engineering

Klyro Web
12 members · 18 tasks

Klyro API
7 members · 24 tasks

Realtime Infrastructure
4 members · 11 tasks
```

---

# 32. Team ↔ Project relationship

A project can have:

```text
project.teamId
```

for a primary team.

But also allow:

```text
project_members
```

for individual collaborators.

This allows:

```text
Engineering
    │
    ├── primary project ownership
    │
    └── Design member
        └── invited individually
```

---

# 33. Cross-team projects

Klyro should support projects involving multiple teams.

Example:

```text
Klyro Mobile App

Primary Team:
Engineering

Participating Teams:
Design
Product
QA
```

Database:

```text
Project
ProjectTeam
```

rather than only:

```text
project.teamId
```

if cross-team collaboration is required.

Recommended model:

```text
Project
ProjectTeam
Team
```

with:

```text
ProjectTeam.role
```

such as:

```text
Owner
Contributor
Observer
```

---

# 34. Team Tasks

Team Tasks should show tasks associated with team projects and team members.

Filters:

```text
All
My Tasks
Unassigned
In Progress
Blocked
Done
```

Do not create a separate task engine.

Teams should consume the existing Klyro Task system.

---

# 35. Team roadmap

Team roadmap shows roadmap objects connected to:

```text
team projects
team milestones
team goals
team tasks
```

Example:

```text
Engineering Roadmap

Q4
│
├── Authentication
├── Realtime Collaboration
├── GitHub Integration
└── Production Infrastructure
```

Again, reuse the existing Klyro Roadmap engine.

---

# 36. Team Meetings

Meetings page:

```text
Upcoming
Past
```

Example:

```text
Engineering Standup
Today · 10:00
8 participants

Architecture Review
Tomorrow · 14:00
5 participants
```

Users can create meetings for the team if they have permission.

---

# 37. Team Chat

Each team can have a team channel.

Example:

```text
Engineering
└── #engineering
```

The Chat system should reference the team:

```text
Channel
teamId
```

Don't build a second messaging system specifically for Teams.

---

# 38. Team Files

Team files can reference:

```text
teamId
```

and be visible according to team/project permissions.

Example:

```text
Engineering Files

Architecture/
API Docs/
Runbooks/
Design Specs/
```

---

# 39. Team Activity

Route:

```text
/workspace/teams/[teamId]/activity
```

Events:

```text
Member joined
Member removed
Task created
Task completed
Project created
Meeting scheduled
File uploaded
Roadmap updated
Role changed
Team settings changed
```

---

# 40. Team activity example

```text
Today

10:42
Mohammed created KLY-204
Realtime collaboration

09:31
Sarah joined Engineering

Yesterday

16:10
John completed
API authentication
```

Activity should use the existing Klyro activity system.

---

# 41. Team settings

Route:

```text
/workspace/teams/[teamId]/settings
```

Sections:

```text
General
Members
Permissions
Notifications
Danger Zone
```

---

# 42. General settings

Fields:

```text
Team name
Description
Icon
Visibility
```

Save button:

```text
Save changes
```

Only authorized users can modify.

---

# 43. Team notifications

Settings:

```text
Team activity
Task assignments
New members
Meetings
Chat mentions
Project updates
```

Users should ultimately control their own notification preferences.

Team administrators should not be able to force personal email notifications unless explicitly supported.

---

# 44. Danger Zone

Owner only:

```text
Delete Team
```

Warning:

> Deleting a team removes the team's membership and team-specific configuration. Projects, tasks, files, and other resources are not automatically deleted unless explicitly configured.

Require:

```text
re-authentication
+
typed confirmation
```

---

# 45. Team deletion behavior

Before implementation, establish a hard rule:

### Recommended

Deleting a team:

```text
Team → deleted
Team memberships → deleted
Team channels → archived/deleted according to retention policy
Team settings → deleted
```

But:

```text
Projects → remain
Tasks → remain
Meetings → remain
Files → remain
Roadmaps → remain
```

because those are independent Klyro entities.

---

# 46. Team database architecture

Recommended:

```text
teams
team_members
team_invitations
team_projects
team_channels
team_activity
```

Potential schema:

```ts
Team {
  id
  workspaceId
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

---

# 47. TeamMember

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

# 48. TeamInvitation

```ts
TeamInvitation {
  id
  teamId
  workspaceId
  email
  tokenHash
  role
  invitedBy
  expiresAt
  acceptedAt
  revokedAt
  createdAt
}
```

Never store the raw token.

---

# 49. ProjectTeam

If supporting multi-team projects:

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

# 50. TeamChannel

```ts
TeamChannel {
  id
  teamId
  workspaceId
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
public
private
announcement
```

---

# 51. Team relationships

The resulting graph:

```text
Workspace
   │
   ├── User
   │
   ├── Team
   │    │
   │    ├── Members
   │    ├── Projects
   │    ├── Tasks
   │    ├── Meetings
   │    ├── Channels
   │    ├── Files
   │    └── Activity
   │
   └── Projects
```

This is important for Klyro's AI and universal search later.

---

# 52. API architecture

Recommended endpoints:

```text
GET    /api/v1/teams
POST   /api/v1/teams

GET    /api/v1/teams/:teamId
PATCH  /api/v1/teams/:teamId
DELETE /api/v1/teams/:teamId
```

Members:

```text
GET    /api/v1/teams/:teamId/members
POST   /api/v1/teams/:teamId/members/invite
PATCH  /api/v1/teams/:teamId/members/:userId
DELETE /api/v1/teams/:teamId/members/:userId
```

Projects:

```text
GET /api/v1/teams/:teamId/projects
```

Tasks:

```text
GET /api/v1/teams/:teamId/tasks
```

Activity:

```text
GET /api/v1/teams/:teamId/activity
```

---

# 53. Team API validation

Every endpoint validates:

```text
authentication
workspace membership
team membership/access
role
input
resource ownership
```

Example:

```text
PATCH /teams/team123
```

must verify:

```text
current user
     ↓
workspace membership
     ↓
team admin/owner
     ↓
validate payload
     ↓
update
```

---

# 54. Authorization matrix

| Action | Owner | Admin | Member |
|---|---:|---:|---:|
| View team | ✓ | ✓ | ✓ |
| Edit team | ✓ | ✓ | — |
| Invite members | ✓ | ✓ | — |
| Remove member | ✓ | ✓ | — |
| Change member role | ✓ | ✓ | — |
| Transfer ownership | ✓ | — | — |
| Delete team | ✓ | — | — |
| View projects | ✓ | ✓ | ✓ |
| Participate | ✓ | ✓ | ✓ |
| View activity | ✓ | ✓ | ✓ |
| Manage settings | ✓ | Limited | — |

For every row, enforce authorization server-side.

---

# 55. Notifications

Team events should generate notifications.

Examples:

```text
TEAM_INVITATION
TEAM_MEMBER_JOINED
TEAM_MEMBER_REMOVED
TEAM_ROLE_CHANGED
TEAM_PROJECT_ADDED
TEAM_MEETING_CREATED
TEAM_MENTION
```

Example:

> Sarah invited you to join Engineering.

Or:

> Mohammed added the Klyro API project to Engineering.

---

# 56. Email notifications

Potential emails:

```text
Team invitation
Role changed
Removed from team
Team announcement
```

Don't email every activity event.

Users should control notification preferences.

---

# 57. Activity events

Add:

```ts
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
```

---

# 58. Search integration

Universal search should eventually return:

```text
Teams
People
Projects
Tasks
Meetings
Files
Channels
```

Example:

```text
Search: Engineering

Teams
Engineering

People
Sarah — Engineering
John — Engineering

Projects
Klyro API
```

Results must respect permissions.

---

# 59. AI integration

Klyro AI should understand teams.

Example user request:

> "What is Engineering working on?"

AI retrieves only authorized information:

```text
Engineering
 ├── Active projects
 ├── Current tasks
 ├── Blockers
 ├── Upcoming meetings
 └── Recent activity
```

Another:

> "Who is working on authentication?"

AI can identify members through task/project relationships.

But:

> AI must never expose information the requesting user cannot access.

---

# 60. Team dashboard metrics

Keep metrics factual.

Examples:

```text
Members: 8
Projects: 6
Active tasks: 24
Completed this week: 17
Upcoming meetings: 3
```

Avoid arbitrary employee-performance scores.

Do not turn:

```text
tasks completed
```

into:

```text
developer performance = 94%
```

unless you have a very carefully defined, transparent product purpose.

---

# 61. Team member profile

Clicking a member can show:

```text
Avatar
Display name
@username
Headline
Bio
Team
Projects
Tasks
Activity
```

Only information permitted by profile/workspace privacy settings.

---

# 62. Presence

Eventually:

```text
Online
Away
Busy
Offline
```

Presence should be:

- optional
- privacy-conscious
- realtime
- not treated as proof of productivity

Don't build surveillance into Teams.

---

# 63. Team templates

Later, Klyro can offer:

```text
Engineering
Product
Design
Marketing
QA
Customer Success
Operations
```

When creating a team:

```text
Create from template
```

can preconfigure:

```text
icon
description
default channel
default permissions
```

This is optional for MVP.

---

# 64. Team onboarding

When a user joins a team:

```text
You've joined Engineering

Members
Projects
Team chat
Upcoming meetings

[Go to Team]
```

Don't overwhelm the user with a separate onboarding wizard.

---

# 65. Responsive design

Desktop:

```text
Sidebar
      +
Team content
```

Tablet:

```text
Sidebar collapses
Team navigation becomes horizontal/scrollable
```

Mobile:

```text
Team header
↓
Tabs/dropdown
↓
Cards
↓
Members
↓
Projects
```

Team member table should become cards on mobile.

---

# 66. Visual design

Use the established Klyro visual system:

```css
background: #ffffff;
background-soft: #f8fafc;

text-primary: #0b1730;
text-secondary: #42526b;
text-muted: #718096;

border: #e5eaf2;

primary: #2563eb;
primary-hover: #1d4ed8;
primary-soft: #eff6ff;

success: #10b981;
warning: #f59e0b;
danger: #ef4444;
```

No purple-heavy styling.

No excessive gradients.

No glassmorphism.

No huge decorative illustrations.

---

# 67. Team card styling

Recommended:

```text
border: 1px solid #e5eaf2
border-radius: 16px
background: #ffffff
padding: 20px
```

Hover:

```text
border → slightly stronger
shadow → subtle
transform → 1–2px
```

Keep animations around:

```text
120–180ms
```

---

# 68. Team page hierarchy

The most important hierarchy should be:

```text
Team identity
      ↓
Members
      ↓
Work
      ↓
Collaboration
      ↓
Activity
```

Not:

```text
Huge decorative team banner
      ↓
random statistics
      ↓
people cards
```

---

# 69. Component structure

Recommended:

```text
components/
└── teams/
    ├── teams-page.tsx
    ├── teams-header.tsx
    ├── teams-search.tsx
    ├── team-card.tsx
    ├── create-team-dialog.tsx
    ├── team-header.tsx
    ├── team-navigation.tsx
    ├── team-overview.tsx
    ├── team-members.tsx
    ├── team-member-row.tsx
    ├── invite-members-dialog.tsx
    ├── team-projects.tsx
    ├── team-tasks.tsx
    ├── team-roadmap.tsx
    ├── team-meetings.tsx
    ├── team-chat.tsx
    ├── team-files.tsx
    ├── team-activity.tsx
    ├── team-settings.tsx
    ├── member-role-menu.tsx
    ├── remove-member-dialog.tsx
    └── delete-team-dialog.tsx
```

---

# 70. Backend modules

```text
packages/core/
└── teams/
    ├── teamService.ts
    ├── teamMemberService.ts
    ├── teamInvitationService.ts
    ├── teamAuthorization.ts
    ├── teamActivityService.ts
    └── teamNotificationService.ts
```

---

# 71. Don't duplicate existing systems

Teams must integrate with existing Klyro modules.

Do **not** create:

```text
TeamTaskService
TeamMeetingService
TeamFileService
TeamChatService
```

as separate systems.

Instead:

```text
Tasks
Projects
Meetings
Files
Chat
```

already exist.

Teams simply establish relationships with them.

---

# 72. Example complete workflow

A workspace owner creates:

```text
Engineering
```

Then:

```text
Create Team
 ↓
Engineering
 ↓
Invite Sarah
John
David
 ↓
They accept
 ↓
Members become:
Owner
Admin
Members
 ↓
Engineering assigned to:
Klyro Web
Klyro API
 ↓
Team tasks appear
 ↓
Engineering channel created
 ↓
Team meeting scheduled
 ↓
Activity records everything
```

---

# 73. Cross-feature example

Suppose:

```text
Engineering
```

has:

```text
Klyro Authentication
```

project.

Project has:

```text
KLY-182
Implement Google authentication
```

Task is assigned to:

```text
Mohammed
```

Task is connected to:

```text
GitHub PR #42
```

PR connects to:

```text
Vercel deployment
```

Klyro's graph becomes:

```text
Engineering
      │
      ▼
Klyro Authentication
      │
      ▼
KLY-182
      │
      ▼
GitHub PR #42
      │
      ▼
Vercel Deployment
      │
      ▼
Production
```

**This is exactly why Teams should be integrated into Klyro's larger project graph.**

---

# 74. Security requirements

Teams must obey all of the security architecture you've just established.

Required:

- server-side authorization
- workspace isolation
- team membership checks
- role checks
- invitation token hashing
- rate-limited invitations
- audit logging
- secure deletion
- no information leakage
- permission-aware search
- permission-aware AI
- CSRF protection
- input validation

A user must never be able to access another team's private information by changing:

```text
/teamId
```

in a URL.

---

# 75. MVP implementation

Build these first:

### Teams directory

- [ ] Teams page
- [ ] Search
- [ ] My Teams
- [ ] Team cards
- [ ] Create team

### Team

- [ ] Overview
- [ ] Members
- [ ] Projects
- [ ] Tasks
- [ ] Activity
- [ ] Settings

### Membership

- [ ] Invite
- [ ] Accept invitation
- [ ] Remove member
- [ ] Roles
- [ ] Ownership

### Security

- [ ] Authorization
- [ ] workspace isolation
- [ ] hashed invitation tokens
- [ ] rate limiting
- [ ] audit events

---

# 76. V2

Then add:

```text
Team Roadmap
Team Meetings
Team Chat
Team Files
Cross-team projects
Team notifications
Advanced search
Presence
Team templates
```

---

# 77. V3

Later:

```text
Team analytics
AI team assistant
Automated team summaries
Team workload views
Advanced permissions
SCIM
Enterprise directory sync
SSO
Custom roles
Team automation
```

---

# 78. Acceptance criteria

The Teams implementation is **not complete** until:

### UI

- [ ] Teams directory works
- [ ] Team cards work
- [ ] Create Team works
- [ ] Team page works
- [ ] Members page works
- [ ] Projects page works
- [ ] Tasks page works
- [ ] Activity works
- [ ] Settings works
- [ ] Responsive layouts work

### Membership

- [ ] Invite works
- [ ] Invitation email works
- [ ] Invitation acceptance works
- [ ] Expired invitation rejected
- [ ] Revoked invitation rejected
- [ ] Duplicate invitation handled
- [ ] Member removal works
- [ ] Role changes work
- [ ] Ownership transfer works

### Authorization

- [ ] Owner permissions work
- [ ] Admin permissions work
- [ ] Member permissions work
- [ ] Private teams protected
- [ ] Cross-workspace access rejected
- [ ] Direct URL manipulation rejected
- [ ] API authorization tested
- [ ] Server Actions authorized

### Integration

- [ ] Teams connect to Projects
- [ ] Teams connect to Tasks
- [ ] Teams connect to Meetings
- [ ] Teams connect to Chat
- [ ] Teams connect to Files
- [ ] Teams connect to Roadmaps
- [ ] Activity events work
- [ ] Notifications work
- [ ] Search works

### Security

- [ ] Invitation tokens hashed
- [ ] No raw tokens logged
- [ ] Rate limiting
- [ ] Input validation
- [ ] Audit logs
- [ ] Permission checks
- [ ] No sensitive data leakage

---

# 79. Final Klyro Teams architecture

The final system should look like:

```text
                         WORKSPACE
                             │
                 ┌───────────┴───────────┐
                 │                       │
               USERS                   TEAMS
                                         │
               ┌─────────────────────────┼────────────────────────┐
               │                         │                        │
            MEMBERS                  PROJECTS                 CHANNELS
               │                         │                        │
               │                         ▼                        │
               │                       TASKS                      │
               │                         │                        │
               │                         ▼                        │
               │                    ROADMAPS                      │
               │                                                  │
               ├──────────────────── MEETINGS                     │
               │                                                  │
               ├──────────────────── FILES                        │
               │                                                  │
               └──────────────────── ACTIVITY                     │
                                                                  │
                                                                  ▼
                                                               CHAT
```

And the most important architectural rule is:

> **Teams are a relationship layer around Klyro's existing workspace resources, not a separate copy of Projects, Tasks, Meetings, Files, or Chat.**

That keeps Klyro's architecture clean and makes the team graph useful everywhere else in the product—from the project dashboard to universal search, notifications, AI, activity, roadmaps, and eventually analytics.