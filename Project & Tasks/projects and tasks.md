# Klyro Tasks — Complete Functional Specification

This documentation defines **everything required for Klyro Tasks to be a fully functional, collaborative task system**, including personal tasks, project tasks, task keys, joining tasks from another user's workspace, permissions, collaboration, dependencies, subtasks, activity, notifications, sharing, task views, and the complete lifecycle.

The goal is that a Klyro task is **not just a checkbox with a title**. It should be a complete, shareable work object that can exist independently, belong to a project, and be collaboratively accessed by people outside the task owner's workspace.

---

# 1. Core Task Philosophy

A Klyro task should be treated as a **first-class workspace object**.

```text
Task
│
├── Identity
├── Description
├── Status
├── Priority
├── Owner
├── Collaborators
├── Project
├── Milestone
├── Labels
├── Dates
├── Time
├── Subtasks
├── Dependencies
├── Files
├── Comments
├── Activity
├── Reminders
├── Roadmap links
├── Calendar links
├── Development links
└── Sharing
```

The task should work in two contexts:

### Personal

```text
User
 └── My Tasks
      └── Personal Task
```

### Collaborative

```text
User A
 └── Task
      │
      ├── User B
      ├── User C
      └── User D
```

The collaborators do **not** need to belong to the same organization for a task to be shared.

---

# 2. Where Tasks Exist

Every user gets:

```text
My Workspace
└── Tasks
```

An organization can have:

```text
Organization
└── Projects
     └── Tasks
```

A task can therefore be:

### Personal task

```text
My Workspace
└── KLY-T-102
```

### Project task

```text
Klyro Website
└── Tasks
     └── KLY-T-102
```

### Shared task

```text
Fareed's Workspace
└── KLY-T-102
       │
       ├── Fareed
       └── Abdul
```

### Organization task

```text
Klyro Inc.
└── Project
     └── Task
```

---

# 3. Creating a Task

The primary button:

> **+ Create Task**

Should be available from:

- Tasks page
- Project page
- Board
- Roadmap
- Calendar
- Dashboard
- Quick Create
- Command palette
- Organization project

---

# 4. Create Task Modal

Don't make task creation unnecessarily complicated, but don't reduce it to a title field either.

Initial modal:

```text
Create Task

Title
[________________________________]

Description
[________________________________]
[________________________________]

Project
[ Select project ]

Status
[ Backlog ▼ ]

Priority
[ No Priority ▼ ]

Assignee
[ Assign someone ]

Due date
[ Select date ]

Create Task
```

Advanced properties can be added after creation.

---

# 5. Task Creation Flow

```text
Click Create Task
       ↓
Enter title
       ↓
Optional description
       ↓
Select project
       ↓
Select status
       ↓
Select priority
       ↓
Assign owner
       ↓
Set dates
       ↓
Create
       ↓
Task workspace opens
```

The task receives its unique identity immediately.

Example:

```text
KLY-182
```

---

# 6. Task Identity

Every task needs:

```text
taskId
taskKey
projectKey
workspaceId
```

Example:

```text
Project:
Klyro Website

Project key:
KLY

Task:
182

Display key:
KLY-182
```

The key should remain stable even if the task is moved between views.

---

# 7. Task Key vs Task Access Key

These should be **different concepts**.

### Task ID

Internal database identifier.

```text
66f1e...
```

Never expose this as the main user-facing identity.

### Task Key

Human-readable identifier.

```text
KLY-182
```

Used throughout Klyro.

### Share Key

Special access identifier.

```text
KLY-TASK-7X4P9Q
```

Used to join/access a task.

This distinction is important.

```text
Internal ID
     ↓
Task Key
     ↓
Share Key
```

---

# 8. Task Main Workspace

When a user opens:

> KLY-182

they should enter a dedicated task workspace.

Example:

```text
┌─────────────────────────────────────────────────────────┐
│ KLY-182                                      •••        │
│ Setup PostgreSQL database                               │
│                                                         │
│ In Progress     High     Due Oct 14                    │
├─────────────────────────────────────────────────────────┤
│                                                         │
│ Description                                             │
│ Configure the production PostgreSQL database...         │
│                                                         │
│ Subtasks                                                │
│                                                         │
│ ☐ Configure PostgreSQL                                  │
│ ☑ Create database                                       │
│ ☐ Configure migrations                                  │
│ ☐ Test connection                                       │
│                                                         │
│ Comments                                                │
│                                                         │
│ Activity                                                │
└─────────────────────────────────────────────────────────┘
```

---

# 9. Task Header

The header should contain:

```text
KLY-182
Setup PostgreSQL database
```

Actions:

```text
Share
Add collaborator
Add to project
Move
Duplicate
Archive
More
```

Status:

```text
Backlog
Planned
Ready
In Progress
In Review
Blocked
Done
Cancelled
```

Priority:

```text
No Priority
Low
Medium
High
Urgent
```

---

# 10. Task Description

Use a proper rich-text editor.

Support:

- paragraphs
- headings
- bold
- italic
- underline
- lists
- numbered lists
- checklists
- code blocks
- inline code
- links
- quotes
- mentions
- attachments

Example:

```text
## Objective

Configure the production PostgreSQL database.

### Requirements

- Production database
- SSL connection
- Migration support
- Backup configuration
```

---

# 11. Task Owner

Every task must have an owner.

```text
Owner
Fareed
```

The owner is the primary person responsible for the task.

Ownership can be transferred.

```text
Owner
[ Fareed ▼ ]

Transfer ownership
```

When ownership changes:

```text
Fareed transferred KLY-182 to Abdul.
```

This generates an activity event.

---

# 12. Collaborators

A task can have multiple collaborators.

```text
Collaborators

Fareed
Abdul
Sarah
```

Collaborators can have different permissions.

```text
Fareed       Owner
Abdul        Editor
Sarah        Commenter
Michael      Viewer
```

---

# 13. Task Permissions

Use four basic access levels:

### Viewer

Can:

- view task
- view comments
- view activity
- view files

Cannot modify.

### Commenter

Viewer permissions +:

- comment
- mention users
- react

### Editor

Commenter permissions +:

- edit description
- edit status
- edit priority
- edit dates
- create subtasks
- modify permitted properties
- upload files

### Owner

Everything, including:

- delete
- transfer ownership
- manage collaborators
- change permissions
- manage share links

---

# 14. Task Sharing

The task header contains:

> **Share**

Click:

```text
Share KLY-182

People with access

Fareed
Owner

Abdul
Editor

Sarah
Commenter

──────────────────

Share with people

[ Search people ]

──────────────────

Share link

[ Copy link ]
```

---

# 15. Task Share Key

The owner can generate a share key.

Example:

```text
Task access key

KLY-TASK-7X4P9Q

[ Copy ]
[ Regenerate ]
```

The key should **not be the internal task ID**.

It should be a cryptographically random token.

---

# 16. Share Key Permissions

When generating the key:

```text
Create Task Access Key

Permission

○ View
○ Comment
○ Edit

Expiration

○ Never
○ 1 hour
○ 24 hours
○ 7 days
○ Custom

Maximum uses

○ Unlimited
○ 1
○ 5
○ 10
```

This makes the system significantly safer than simply exposing a task ID.

---

# 17. Joining a Task

Every user's Tasks page should have:

> **Join Task**

Example:

```text
My Tasks

[ + Create Task ] [ Join Task ]

────────────────────────────────
My Tasks
...
```

Click:

```text
Join a Task

Enter the task access key

┌────────────────────────────┐
│ KLY-TASK-7X4P9Q            │
└────────────────────────────┘

[ Continue ]
```

---

# 18. Key Validation

Backend checks:

```text
Does key exist?
        ↓
Is key active?
        ↓
Has it expired?
        ↓
Has usage limit been reached?
        ↓
Does user already have access?
        ↓
What permission does the key grant?
```

If valid:

```text
Task Found

Setup PostgreSQL database

KLY-182

Owner
Fareed

Access
Editor

[ Join Task ]
```

---

# 19. Successful Join

After clicking Join:

```text
Task joined successfully.

KLY-182
Setup PostgreSQL database

[ Open Task ]
```

The task now appears in:

> **My Tasks → Shared With Me**

and optionally:

> **My Tasks → Joined Tasks**

---

# 20. How the Task Appears to the Other Person

This is important.

The task should **not be duplicated**.

There is still only one task.

User A:

```text
Fareed's Workspace

KLY-182
Setup PostgreSQL database
```

User B:

```text
Abdul's Workspace

Shared With Me

KLY-182
Setup PostgreSQL database

Owner: Fareed
Access: Editor
```

Both are looking at the **same underlying task**.

---

# 21. Task Source Indicator

For shared tasks, clearly indicate ownership.

Example:

```text
KLY-182

Setup PostgreSQL database

Owned by
Fareed

Shared with you
Editor
```

This avoids confusion.

---

# 22. Shared Task in User B's Task List

Example:

```text
MY TASKS

My Tasks
────────────────────────

KLY-201
Build login page
Owner: Me

KLY-202
Create dashboard
Owner: Me


SHARED WITH ME
────────────────────────

KLY-182
Setup PostgreSQL database
Owner: Fareed

KLY-190
Design authentication
Owner: Sarah
```

This distinction should be visually obvious.

---

# 23. Shared Task Does Not Become Owned

Joining a task does **not** automatically make the joining user its owner.

```text
Owner:
Fareed

Collaborators:
Abdul
Sarah
```

If Abdul wants ownership:

```text
Transfer ownership
```

Only the owner or authorized administrator can do this.

---

# 24. Shared Task Activity

Everyone with access sees relevant activity.

```text
Activity

10:42
Abdul joined the task.

10:45
Abdul changed status:
Ready → In Progress

11:02
Fareed added a comment.

11:20
Sarah uploaded:
database-schema.pdf
```

---

# 25. Real-Time Collaboration

If two people have the task open simultaneously:

```text
Fareed                    Abdul
   │                         │
   │     KLY-182             │
   │                         │
   └──────── WebSocket ──────┘
```

Changes should appear without refreshing.

For example:

Abdul changes:

```text
Status:
In Progress → Done
```

Fareed's screen updates immediately.

---

# 26. Conflict Handling

If two users edit simultaneously, don't silently overwrite changes.

For rich text:

Use a collaborative editor architecture later.

For properties:

Use server-authoritative updates with timestamps/version numbers.

Example:

```text
Task version: 24

User A edits
      ↓
Version 25

User B edits old Version 24
      ↓
Conflict detected
```

Then resolve appropriately.

---

# 27. Task Comments

Comments should be threaded.

```text
Comments

Abdul
I think we should use PostgreSQL 16.

    Fareed
    Agreed.

    Sarah
    I'll prepare the migration.

[ Write a comment... ]
```

Support:

- replies
- mentions
- attachments
- editing
- deletion
- reactions
- timestamps

---

# 28. Mentions

Users can mention collaborators:

```text
@Fareed
@Abdul
@Sarah
```

Mention notification:

```text
Fareed mentioned you in KLY-182.
```

---

# 29. Task Attachments

Allow:

- images
- PDFs
- documents
- spreadsheets
- ZIP files
- source files

Example:

```text
Files

database-schema.pdf
architecture.png
migration.sql
```

Each attachment should record:

```text
uploadedBy
uploadedAt
fileSize
mimeType
version
```

---

# 30. Subtasks

Tasks can contain nested subtasks.

Example:

```text
KLY-182
Setup PostgreSQL

├── KLY-183 Create database
├── KLY-184 Configure environment
├── KLY-185 Configure migrations
└── KLY-186 Test connection
```

Progress:

```text
2 / 4 completed
50%
```

---

# 31. Subtask Ownership

Each subtask can have its own owner.

```text
Create database
Owner: Fareed

Configure migrations
Owner: Abdul

Test connection
Owner: Sarah
```

The parent task still has one overall owner.

---

# 32. Dependencies

Tasks can relate to each other.

Supported relationships:

```text
Blocks
Blocked by
Depends on
Related to
Duplicate of
```

Example:

```text
KLY-182
Setup database
      │
      │ blocks
      ▼
KLY-190
Build API
```

---

# 33. Blocked State

If a task is blocked:

```text
Status: Blocked

Blocked by:
KLY-182 Setup database
```

Show this prominently.

```text
⚠ Blocked by KLY-182
```

---

# 34. Labels

Tasks support labels:

```text
frontend
backend
database
bug
feature
security
urgent
documentation
```

Users/organizations can create custom labels.

Each label has:

```text
name
description
color
workspaceId
```

---

# 35. Task Dates

Tasks should support:

```text
Start date
Start time

Due date
Due time

Duration
Timezone
```

Example:

```text
Start:
Oct 12, 2:00 PM

Due:
Oct 14, 5:00 PM

Duration:
2 days
```

---

# 36. Task Reminders

A task can have multiple reminders.

```text
Reminders

Oct 12 — 1:30 PM
Oct 13 — 9:00 AM
Oct 14 — 4:00 PM
```

This connects directly to the Calendar/Reminder system.

---

# 37. Natural Language Task Creation

Eventually allow:

> Create a task to configure PostgreSQL tomorrow at 2 PM, high priority.

Klyro interprets:

```text
Title:
Configure PostgreSQL

Date:
Tomorrow

Time:
2:00 PM

Priority:
High
```

Before creating, show:

```text
Create this task?

Configure PostgreSQL
Tomorrow · 2:00 PM
High priority

[Create Task]
[Edit]
```

---

# 38. Task → Calendar

A task can be scheduled.

```text
Schedule task

Date
Oct 12

Time
2:00 PM

Duration
2 hours

[Schedule]
```

It appears on Calendar.

---

# 39. Calendar → Task

A calendar block can be converted into a task:

```text
2:00 PM
Setup database

[Convert to Task]
```

Then Klyro creates:

```text
KLY-312
Setup database
```

and links the calendar event.

---

# 40. Roadmap → Task

A roadmap object can create a task.

```text
Roadmap Object

Authentication

[Convert to Task]
```

Creates:

```text
KLY-240
Authentication
```

The roadmap object stores:

```text
linkedTaskId
```

So both remain connected.

---

# 41. Task → Roadmap

A task can also be placed on a roadmap.

```text
KLY-182

[Add to Roadmap]
```

Select:

```text
Q4 Product Roadmap
```

Now the roadmap contains a live representation of the task.

---

# 42. Project Association

A task may belong to a project.

```text
Project:
Klyro Website
```

Moving a task:

```text
Move to project
```

should update its context without destroying its identity.

---

# 43. Task Views

The Tasks page should have:

### List

```text
KLY-182  Setup database      In Progress
KLY-190  Build API           Ready
KLY-201  Login page          Done
```

### Board

```text
BACKLOG       IN PROGRESS       DONE

Task A        Task C            Task F
Task B        Task D            Task G
```

### Timeline

Shows task duration.

### Calendar

Shows task dates.

### Shared With Me

Only externally shared tasks.

---

# 44. Task Filters

Filters:

```text
Status
Priority
Assignee
Owner
Project
Organization
Labels
Milestone
Due date
Created date
Shared
Personal
Completed
Overdue
Blocked
```

---

# 45. Task Sorting

Sort by:

```text
Due date
Priority
Created date
Updated date
Status
Assignee
Project
```

---

# 46. My Tasks

The user's personal Tasks page:

```text
Tasks

┌─────────────────────────────────────┐
│ + Create Task       Join Task       │
└─────────────────────────────────────┘

My Tasks
Shared With Me
Assigned to Me
Created by Me
Completed
Archived
```

---

# 47. Join Task History

Include a section:

```text
Joined Tasks
```

This allows users to easily find tasks they joined using a key.

Example:

```text
Joined Tasks

KLY-182
Setup PostgreSQL
Owner: Fareed

KLY-203
Mobile authentication
Owner: Sarah
```

---

# 48. Leave Task

A collaborator should be able to leave a shared task.

```text
•••
Leave Task
```

Confirmation:

```text
Leave KLY-182?

You will no longer have access unless you're invited again.

[Leave Task]
[Cancel]
```

The owner cannot leave without transferring ownership first.

---

# 49. Remove Collaborator

Owner:

```text
Collaborators

Abdul
Editor

•••

Remove access
```

Confirmation:

```text
Remove Abdul?

They will lose access to this task.

[Remove]
```

---

# 50. Regenerating a Share Key

If the owner believes the key was leaked:

```text
Share

Current key:
KLY-TASK-7X4P9Q

[Regenerate Key]
```

After regeneration:

```text
Previous key:
Invalid

New key:
KLY-TASK-9F2X8A
```

Existing collaborators **should not lose access**.

The key controls future access, not existing membership.

---

# 51. Revoking a Share Link

The owner can revoke individual access links.

```text
Active Links

Task Editor Link
Created Sep 25
Never expires

[Revoke]
```

After revocation:

```text
This link is no longer active.
```

---

# 52. Task Privacy

Default:

```text
Private
```

A task should never become publicly accessible merely because someone knows the task ID.

Access requires:

- direct invitation
- valid share key/link
- organization membership with appropriate permission
- authorized project access

---

# 53. Security Model

The backend must verify authorization **on every request**.

Never rely on:

```text
if frontend says userCanEdit
```

Instead:

```text
Request
 ↓
Authenticated user
 ↓
Task lookup
 ↓
Access check
 ↓
Permission check
 ↓
Action
```

Example:

```text
PATCH /tasks/KLY-182

User:
Abdul

Task permission:
Viewer

Result:
403 Forbidden
```

---

# 54. Task Access Table

A useful backend concept:

```text
TaskAccess

id
taskId
userId

role
source

createdAt
updatedAt
```

`source` could be:

```text
OWNER
DIRECT_INVITE
SHARE_KEY
ORGANIZATION
PROJECT
```

Example:

```text
taskId: KLY-182
userId: Abdul
role: EDITOR
source: SHARE_KEY
```

---

# 55. Task Share Key Table

```text
TaskShareLink

id
taskId
createdBy
tokenHash
permission
expiresAt
maxUses
useCount
revokedAt
createdAt
```

Important:

**Don't store the raw share token in the database.**

Store a secure hash of it.

---

# 56. Task Core Database Model

A strong initial model:

```text
Task
├── id
├── key
├── projectId
├── workspaceId
├── organizationId
├── ownerId
├── title
├── description
├── status
├── priority
├── startDate
├── startTime
├── dueDate
├── dueTime
├── timezone
├── estimatedHours
├── actualHours
├── completedAt
├── archivedAt
├── createdAt
└── updatedAt
```

---

# 57. Supporting Tables

```text
TaskCollaborator
TaskAssignee
TaskDependency
TaskSubtask
TaskLabel
TaskAttachment
TaskComment
TaskCommentReaction
TaskReminder
TaskShareLink
TaskAccess
TaskActivity
TaskCalendarEvent
```

Depending on your architecture, some relationships can be combined, but keeping the domain explicit makes permissions and querying easier.

---

# 58. Task Activity Events

Create standardized events:

```text
TASK_CREATED
TASK_UPDATED
TASK_DELETED

TASK_ASSIGNED
TASK_UNASSIGNED

TASK_STATUS_CHANGED
TASK_PRIORITY_CHANGED

TASK_DUE_DATE_CHANGED

TASK_COLLABORATOR_ADDED
TASK_COLLABORATOR_REMOVED

TASK_SHARED
TASK_SHARE_LINK_CREATED
TASK_SHARE_LINK_REVOKED

TASK_JOINED
TASK_LEFT

TASK_COMMENT_CREATED
TASK_COMMENT_UPDATED
TASK_COMMENT_DELETED

TASK_ATTACHMENT_ADDED
TASK_ATTACHMENT_REMOVED

TASK_SUBTASK_CREATED
TASK_SUBTASK_COMPLETED

TASK_DEPENDENCY_CREATED
TASK_DEPENDENCY_REMOVED

TASK_COMPLETED
TASK_REOPENED
```

---

# 59. Notifications

Examples:

### Assignment

> Fareed assigned you KLY-182.

### Mention

> Sarah mentioned you in KLY-182.

### Shared

> Fareed shared KLY-182 with you.

### Joined

> Abdul joined KLY-182.

### Status

> KLY-182 was moved to Done.

### Due soon

> KLY-182 is due tomorrow.

### Overdue

> KLY-182 is overdue.

---

# 60. Task Notification Preferences

Users should control:

```text
Task assignments
Mentions
Comments
Status changes
Due dates
Share invitations
Join requests
Collaborator changes
```

Delivery:

```text
In-app
Email
Push
Slack
Teams
```

---

# 61. Task Search

Global search must index:

```text
Task key
Title
Description
Comments
Labels
Project
Owner
Assignees
Collaborators
```

Search:

```text
KLY-182
```

should immediately locate the task.

Search:

```text
database
```

can return:

```text
KLY-182 Setup PostgreSQL
KLY-190 Database migrations
Backend Roadmap
database-schema.pdf
```

---

# 62. Task Duplication

Users can duplicate a task.

```text
Duplicate Task
```

Options:

```text
☑ Description
☑ Subtasks
☑ Labels
☑ Attachments
☐ Comments
☐ Activity
☑ Dependencies
☐ Collaborators
```

The new task gets a new task key.

---

# 63. Task Templates

A task can become a template.

Example:

```text
Create API Endpoint
```

Template:

```text
Create API Endpoint

Description:
...

Subtasks:
☐ Create route
☐ Create controller
☐ Validate input
☐ Write tests
☐ Documentation
```

Then users can create future tasks from it.

---

# 64. Archive vs Delete

Don't immediately delete tasks.

```text
Active
   ↓
Archived
   ↓
Trash
   ↓
Permanent deletion
```

For organizations, permanent deletion can require appropriate permissions.

---

# 65. Task Completion

When a task becomes Done:

```text
Status:
Done

Completed:
Sep 25, 2026
14:42
```

Activity:

```text
Fareed completed KLY-182.
```

If it is reopened:

```text
KLY-182 was reopened.
```

---

# 66. Completion Rules

Organizations can optionally require:

```text
Description
Assignee
Due date
Subtasks completed
Linked PR
```

before allowing completion.

Example:

```text
Cannot complete this task.

2 subtasks remain incomplete.
```

This should be configurable rather than forced globally.

---

# 67. Task Automation

Eventually:

```text
WHEN task moves to In Review
IF project requires PR
THEN require linked PR
```

Other examples:

```text
WHEN task becomes overdue
THEN notify owner
```

```text
WHEN PR is merged
THEN move task to Done
```

```text
WHEN task becomes Blocked
THEN notify project owner
```

---

# 68. Development Integration

A task can connect to:

```text
Repository
Branch
Issue
Pull Request
Commit
Deployment
```

Example:

```text
KLY-182

Development

Repository:
klyro-api

Branch:
kly-182-postgres

Pull Request:
#183

Deployment:
Preview #452
```

This connects your task system to the larger Klyro architecture without making Klyro itself GitHub.

---

# 69. Task Links

Tasks should support arbitrary links:

```text
Figma
Notion
Google Drive
GitHub
Jira
Linear
External URL
```

Example:

```text
Related Links

Figma design
Architecture document
GitHub PR
```

---

# 70. Task Audit Trail

For organizations especially, maintain an audit trail.

Example:

```text
Audit Log

Sep 25
14:32
Fareed changed priority
Medium → High

14:21
Abdul joined via task key

14:10
Fareed created task
```

This is different from the normal activity feed because audit logs should be more authoritative and harder to alter.

---

# 71. Complete User A → User B Flow

This is the exact experience you're describing.

### User A

Creates:

```text
KLY-182
Setup PostgreSQL database
```

Then:

```text
Share
 ↓
Generate Task Key
 ↓
KLY-TASK-7X4P9Q
 ↓
Copy
```

User A sends:

> Join this Klyro task using `KLY-TASK-7X4P9Q`.

---

### User B

Opens Klyro.

Goes:

```text
Tasks
 ↓
Join Task
```

Enters:

```text
KLY-TASK-7X4P9Q
```

Klyro shows:

```text
Task Found

KLY-182
Setup PostgreSQL database

Owner
Fareed

Project
Klyro Backend

Permission
Editor

[Join Task]
```

User clicks:

**Join Task**

---

### User B's workspace

The task now appears under:

```text
Tasks

My Tasks
Shared With Me

────────────────────────

Shared With Me

KLY-182
Setup PostgreSQL database

Owner: Fareed
Editor
```

User B opens it.

They see the same task:

```text
KLY-182

Setup PostgreSQL database

Owner
Fareed

Collaborators
Fareed
Abdul

Status
In Progress

Priority
High

Due
Oct 14
```

User B edits the task.

User A sees the change in real time.

That is **one task**, not two copies.

---

# 72. Task Lifecycle

The complete lifecycle should be:

```text
CREATE
  ↓
PLAN
  ↓
ASSIGN
  ↓
SHARE
  ↓
COLLABORATE
  ↓
SCHEDULE
  ↓
WORK
  ↓
REVIEW
  ↓
COMPLETE
  ↓
ARCHIVE
```

And at any point:

```text
BLOCKED
CANCELLED
REOPENED
TRANSFERRED
```

---

# 73. The Final Tasks Architecture

I would structure the Klyro task subsystem like this:

```text
TASK ENGINE
│
├── Task Creation
│
├── Task Workspace
│
├── Task Properties
│
├── Task Ownership
│
├── Assignees
│
├── Collaborators
│
├── Permissions
│
├── Task Sharing
│   ├── Share Links
│   ├── Share Keys
│   ├── Direct Invitations
│   └── Access Control
│
├── Subtasks
│
├── Dependencies
│
├── Labels
│
├── Comments
│
├── Attachments
│
├── Activity
│
├── Notifications
│
├── Reminders
│
├── Calendar Integration
│
├── Roadmap Integration
│
├── Project Integration
│
├── Development Integration
│
├── Search
│
├── Templates
│
├── Automation
│
├── Audit Logs
│
└── Real-time Collaboration
```

---

# 74. Most Important Rule

The most important architectural rule for the implementation is:

> **A shared task is never duplicated into another user's workspace.**

Instead:

```text
                 ┌──────────────┐
                 │   TASK       │
                 │   KLY-182    │
                 └──────┬───────┘
                        │
             ┌──────────┴──────────┐
             │                     │
       ┌─────▼─────┐         ┌─────▼─────┐
       │  Fareed   │         │   Abdul   │
       │   Owner   │         │ Collabor. │
       └───────────┘         └───────────┘
```

Both users have **access to the same canonical task**.

Their workspaces simply provide different views of that task.

This prevents:

- duplicated tasks
- conflicting copies
- synchronization nightmares
- inconsistent statuses
- broken comments
- duplicated activity
- confusing ownership

And it gives Klyro the foundation for the larger system:

```text
                    TASK
                     │
       ┌─────────────┼─────────────┐
       │             │             │
     Roadmap       Calendar      Project
       │             │             │
       └─────────────┼─────────────┘
                     │
               Collaborators
                     │
                     ▼
                Development
                     │
                     ▼
                   PR
                     │
                     ▼
                Deployment
```

**That should be the canonical Klyro Task architecture.**

---

# 75. Join Project — Projects Are the Unit Users Join

Decision: **the project is what users join with a key**, not the individual task.

Rationale: joining one task at a time fragments collaboration. When a user joins
a project, they immediately see **all of its tasks and roadmaps** and can
collaborate on everything inside it. Per-task share keys remain as a secondary,
granular mechanism for single-task collaboration.

```text
User A                          User B
  │                                │
  │  Share Project                 │
  │  KLY-FAREED-PROJ-…            │
  │ ─────────────────────────────▶ │
  │                                │ Join with key
  │                                │       ↓
  │                                │ Become project member
  │                                │       ↓
  │         PROJECT                │
  │    ┌──────┴──────┐             │
  │  Tasks        Roadmaps         │
  │    │             │             │
  │    └──────┬──────┘             │
  │           │                    │
  │     visible to both ◀──────────┘
```

## Project key

```text
KLY-FAREED-PROJ-9X4K7Q2M8P3A6B5
```

Format: `KLY-<OWNER>-PROJ-<15 chars>`.

- `<OWNER>` is the project owner's username (uppercased, alphanumeric).
- The 15-char suffix mixes letters and digits (unambiguous alphabet, no 0/O/1/I).
- **Auto-generated at project creation** — the Create Project dialog shows the
  format up front, and the fresh key is presented immediately after creation.
- Uniqueness is enforced twice: the hash is checked against all existing keys
  (regenerated on collision) and a unique index backstops it — a key never
  matches another project.
- Stored as a hash only (never raw); shown once, like an API key.
- Every project owns ONE permanent primary key (contributor role, never
  expires, unlimited uses). Rotating it keeps all existing members.
- Additional temporary keys can grant `viewer` | `contributor` | `maintainer`
  with optional expiration and max uses.
- Revoking a key never removes members.

## Join flow

```text
Join with key
  ↓
Enter KLY-FAREED-PROJ-9X4K7Q2M8P3A6B5
  ↓
Preview: project name, key, role you'll get
  ↓
Join Project
  ↓
Project appears in your Projects (even outside its workspace)
Tasks + Roadmaps become visible
```

The same join box also accepts `KLY-TASK-XXXXXX` task keys for single tasks.

## Membership rules

- Project contributors+ collaborate on all project tasks and roadmaps.
- Viewers read everything but cannot create/edit.
- Members can leave; the last owner must transfer ownership first.
- Owner/maintainer manage members, roles, and keys.