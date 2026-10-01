# Klyro Work Item Detail View — Full Product & Implementation Documentation

## 1. My Goal

I want Klyro to have a **complete enterprise-grade Work Item Detail View** inspired by the way Jira opens a work item when a user clicks its key.

I do **not** want a static task popup.

I want this to be a real operational workspace where a user can open something like:

> `KLY-142 — Design the new onboarding flow`

and manage **everything related to that piece of work** without leaving the current Space.

The detail view must connect to:

- Tasks
- Projects
- Spaces
- Teams
- People
- Workflows
- Subtasks
- Dependencies
- Comments
- Activity/history
- Files
- Labels
- Dates
- Priorities
- Assignees
- Meetings
- Chat
- Roadmaps
- GitHub/development integrations
- Pull requests
- Deployments
- AI
- Notifications
- Automations
- Permissions

The key principle is:

> **A Klyro work item is not just a task record. It is the central context for a piece of work.**

Jira's current work-item model similarly treats work items as the building blocks of a Space, with fields, subtasks, linked work, workflows and activity surrounding the work itself. 

---

# 2. What I Want the User to See

When someone clicks a task key anywhere in Klyro:

```text
KLY-142
```

the application should open a **Work Item Detail View**.

It should appear as a large overlay/drawer over the current page rather than forcing the user to navigate away.

Example:

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ KLY-142   Design the new onboarding flow             🔒 👁 ↗ ⋯ ⛶  ×         │
├───────────────────────────────────────────────┬──────────────────────────────┤
│                                               │                              │
│ Design the new onboarding flow                │ Status                       │
│                                               │ [ In Progress ▼ ]            │
│ Description                                   │                              │
│ ───────────────────────────────────────────   │ Details                      │
│ Design the complete onboarding experience     │                              │
│ for new Klyro users.                          │ Assignee   Mohammed           │
│                                               │ Priority   High               │
│                                               │ Parent     Website Redesign   │
│ Subtasks                                      │ Due date   Nov 13, 2026       │
│ ───────────────────────────────────────────   │ Labels     onboarding        │
│ □ Research                                    │ Team       Frontend            │
│ □ Design                                     │ Start      Nov 1               │
│ □ Prototype                                  │                              │
│                                               │ Development                  │
│ Linked work                                  │ Branch     ...                │
│ ───────────────────────────────────────────   │ PR         ...                │
│ KLY-135 blocks this                           │ Deployment ...                │
│ KLY-148 relates to this                      │                              │
│                                               │                              │
│ Activity                                      │                              │
│ All | Comments | History | Work Log           │                              │
│                                               │                              │
│ [ Add a comment...                         ] │                              │
│                                               │                              │
└───────────────────────────────────────────────┴──────────────────────────────┘
```

The exact visual design should be Klyro's own, not a pixel-for-pixel Jira clone.

---

# 3. Core Design Philosophy

I want five things from this interface:

### 3.1 Everything important should be immediately visible

A developer should not need to open five menus to discover:

- who owns the task
- what its status is
- its priority
- its deadline
- its parent
- what blocks it
- what it blocks
- what code is associated with it
- what happened recently

---

### 3.2 Editing should be inline

I do **not** want unnecessary "Edit Task" dialogs.

For example:

```text
Assignee    Mohammed Fareed
```

Clicking the value should open the assignee selector.

Changing it should immediately save.

Jira similarly uses inline updates for work-item fields rather than requiring a separate save operation. 

---

### 3.3 The interface should be contextual

If the task belongs to:

```text
Klyro Platform
    ↓
Website Redesign
    ↓
KLY-142
```

the user should always be able to understand that relationship.

---

### 3.4 Actions must have real consequences

If I click:

> Assign to me

the task's assignee must actually change.

If I click:

> In Review

the workflow must actually transition.

If I create a branch:

> the branch must actually be associated with the task.

If I mention someone:

> they should receive the appropriate notification.

No fake UI.

---

### 3.5 Everything should produce traceable activity

Important changes should generate activity:

```text
Mohammed changed status
To Do → In Progress

Mohammed assigned the task to Abdul

Mohammed changed priority
Medium → High

Abdul added a comment

Mohammed changed the due date
Nov 12 → Nov 15
```

Jira's activity model similarly separates comments, history and work logs while allowing them to be viewed together. 

---

# 4. Header

The top of the Work Item Detail View is extremely important.

Example:

```text
[KLY-142]  Design the new onboarding flow
```

The header contains:

```text
Work Type
Work Item Key
Title
Lock/Visibility
Watch
Share
More
Expand
Close
```

---

# 5. Work Item Key

Example:

```text
KLY-142
```

The key must be:

- unique inside the organization/Space namespace
- searchable
- copyable
- linkable
- usable in comments
- usable in chat
- usable in meetings
- usable by the API

Clicking the key should copy the work-item URL.

Example:

```text
https://app.klyro.com/workspaces/acme/spaces/platform/work-items/KLY-142
```

Klyro should also recognize references such as:

```text
KLY-142
```

inside:

- Chat
- Comments
- Meeting notes
- Documents
- Activity
- AI conversations

and render them as clickable references.

Jira similarly supports copying a work-item link directly from the work-item key. 

---

# 6. Work Item Type

The work-item type should appear near the key.

Examples:

```text
Task
Bug
Feature
Story
Epic
Improvement
Milestone
Request
Deliverable
Subtask
```

Example:

```text
🐛 KLY-142
```

Clicking the work-item type should allow authorized users to change it.

Example:

```text
Change work type

Task
Feature
Bug
Story
Improvement
```

Changing type must:

1. validate permissions
2. validate whether the new type is allowed
3. preserve compatible fields
4. update activity
5. trigger automation where applicable
6. notify relevant users where configured

Jira also allows a work item to be changed to another work type from its detail view. 

---

# 7. Title

The title is directly editable.

Example:

```text
Design the new onboarding flow
```

Click:

```text
Design the new onboarding flow
```

→ becomes an input.

Press:

```text
Enter
```

or click outside.

Save automatically.

Rules:

- required
- reasonable maximum length
- trim whitespace
- prevent empty titles
- preserve history
- update search index
- update activity

Activity:

```text
Mohammed renamed this work item
"Design onboarding"
→
"Design the new onboarding flow"
```

---

# 8. Top-Level Actions

The top-right area should contain:

```text
[Lock] [Watch] [Share] [...] [Expand] [Close]
```

---

# 9. Lock / Visibility

The lock icon represents restricted access.

It should show:

```text
Visibility

○ Everyone with access to this Space

○ Restricted

   Only selected people and teams can access this work item.
```

Potential future options:

```text
Space members
Project members
Team members
Specific people
```

Changing visibility must immediately enforce authorization.

This is not merely a UI flag.

Every:

- API request
- WebSocket request
- file request
- comment request
- attachment request
- AI request
- integration request

must verify the work item's visibility.

---

# 10. Watch / Follow

I want Klyro to have a **Watch** system.

When the user watches a work item, they receive notifications for configured events.

For example:

```text
✓ You are watching this work item
```

Notifications can include:

- new comment
- status change
- assignment change
- priority change
- due date change
- new attachment
- linked work item
- PR update
- deployment
- mention
- meeting connected to task

Jira uses watching to notify users when watched work items are commented on, edited or transitioned. 

Klyro should go further by allowing notification preferences.

Example:

```text
Watch KLY-142

☑ Comments
☑ Status changes
☑ Assignment
☑ Due dates
☑ Development activity
☐ All activity
```

---

# 11. Share

Clicking Share opens:

```text
Share work item

KLY-142

[ Copy link ]

Share with:
[ Search people or teams ]

Permission:
○ Viewer
○ Commenter
○ Editor

[ Send ]
```

The system should also support:

```text
Copy link
Copy work-item key
Share to Klyro Chat
Share to meeting
Share externally
```

External sharing must be governed by Space/Organization security policies.

---

# 12. More Actions Menu

The `•••` menu should contain secondary actions.

### General

```text
Edit
Move
Clone
Copy link
Copy key
Add to favorites
Archive
Delete
```

### Organization

```text
Convert work type
Change parent
Change Space
```

### Work

```text
Create subtask
Create linked work item
Log time
Add dependency
```

### Development

```text
Create branch
Create pull request
Link repository
```

### Automation

```text
Create automation
View automation activity
```

### Export

```text
Export PDF
Export
```

### Administrative

Only where authorized:

```text
Change security
Change permissions
View audit trail
```

Jira similarly places actions such as move and clone in its More Actions menu. 

---

# 13. Expand / Full-Screen

Clicking the expand button should transform:

```text
Drawer
```

into:

```text
Full-page work item
```

without losing state.

URL becomes:

```text
/work-items/KLY-142
```

The user should still have:

```text
← Back
```

and navigation to previous/next work items.

---

# 14. Close

Clicking `×` closes the detail view.

The user returns exactly where they were.

For example:

```text
Space → Board → KLY-142
```

Close should return them to:

```text
Space → Board
```

not Home.

If unsaved rich-text content exists, warn before closing.

---

# 15. Status

At the top of the right sidebar:

```text
[ In Progress ▼ ]
```

Clicking it opens:

```text
Change status

Backlog
To Do
In Progress
In Review
Blocked
Done
Cancelled
```

But the available statuses must come from the Space's workflow.

Do **not** hard-code these globally.

Example:

```text
Software workflow:

Backlog
 ↓
To Do
 ↓
In Progress
 ↓
In Review
 ↓
Done
```

Another Space could use:

```text
Planned
Active
Review
Approved
Complete
```

The transition system must validate:

- current status
- target status
- workflow
- user permission
- transition rules
- required fields
- validators
- automation

---

# 16. AI / Improve Task

The screenshot shows an AI-style:

```text
Improve Task
```

Klyro should have its own AI action.

Click:

```text
Improve Task
```

opens:

```text
Improve this work item

☑ Improve title
☑ Improve description
☑ Suggest acceptance criteria
☑ Suggest subtasks
☑ Suggest priority
☑ Find related work
☑ Detect missing information

[ Generate suggestions ]
```

Important:

**AI must suggest first.**

It should not silently modify the work item.

Example:

```text
Suggested description

This task should cover...

[ Apply ]
[ Ignore ]
```

For sensitive operations:

```text
AI wants to create 4 subtasks.

[ Review 4 subtasks ]
```

Then user confirms.

AI must respect work-item permissions.

---

# 17. Main Content Area

The left/main section should contain the actual context of the work.

Recommended order:

```text
Title

Description

Acceptance Criteria

Subtasks

Linked Work

Dependencies

Attachments / Files

Development

Activity
```

---

# 18. Description

The description is a rich editor.

It must support:

- paragraphs
- headings
- bold
- italic
- lists
- numbered lists
- checklists
- code blocks
- inline code
- links
- tables
- images
- files
- mentions
- work-item references
- project references
- meeting references
- roadmap references

Example:

```text
## Objective

Create the onboarding experience for new users.

## Requirements

- Personal workspace creation
- Team site creation
- Invite teammates
- Create first Space
```

Autosave should be enabled.

---

# 19. Acceptance Criteria

I want this to be a first-class section.

Example:

```text
Acceptance criteria

☐ User can choose Personal Workspace
☐ User can create Team Site
☐ User can invite members
☐ User is automatically redirected to Space
```

Completion:

```text
3 / 4 complete
```

This can later be used by AI and QA.

---

# 20. Subtasks

The Subtasks section should allow:

```text
+ Add subtask
```

Example:

```text
Subtasks

☑ KLY-143 Research onboarding
☐ KLY-144 Design onboarding
☐ KLY-145 Implement onboarding
☐ KLY-146 Test onboarding
```

Each subtask has:

- key
- title
- assignee
- status
- priority
- due date
- completion state

Clicking a subtask opens its own detail view.

Klyro should support:

```text
Parent
  ↓
Task
  ├── Subtask
  ├── Subtask
  └── Subtask
```

Jira likewise supports child/subtask work items associated with a parent. 

---

# 21. Linked Work

This is different from subtasks.

Example:

```text
Linked work

KLY-135
blocks
KLY-142

KLY-148
relates to
KLY-142

KLY-151
is blocked by
KLY-142
```

Supported relationships:

```text
blocks
is blocked by
relates to
duplicates
is duplicated by
clones
is cloned by
depends on
required by
implements
implemented by
```

The relationship must be bidirectional.

If:

```text
KLY-142 blocks KLY-150
```

then KLY-150 must display:

```text
Blocked by KLY-142
```

Jira's linked-work model similarly supports relationships such as blocks, relates to, clones and duplicates. 

---

# 22. Add Linked Work

Click:

```text
Add linked work
```

opens:

```text
Link work

Relationship:
[ Blocks ▼ ]

Work item:
[ Search KLY-... ]

[ Link ]
```

Also:

```text
+ Create linked work item
```

This should allow:

```text
Relationship
Title
Description
Assignee
Priority
```

then create and automatically link.

---

# 23. Dependencies

Klyro should treat dependencies as structured relationships rather than merely text.

Example:

```text
Dependencies

Blocked by:
KLY-101 API authentication

Blocks:
KLY-156 Mobile release

Depends on:
KLY-112 Database migration
```

These relationships should influence:

- Roadmap
- Timeline
- Board
- AI
- notifications
- analytics
- project health

Example:

```text
⚠ This task is blocked by KLY-101
```

---

# 24. Activity

This is one of the most important sections.

Tabs:

```text
All
Comments
History
Work Log
```

Potential future:

```text
Meetings
Development
AI
```

---

# 25. Comments

The comment editor should support:

```text
Type a comment...
```

Features:

- mentions
- markdown/rich text
- code blocks
- attachments
- images
- links
- emojis/reactions
- task references
- edit
- delete
- reply
- copy link

Example:

```text
@Abdul the API contract needs to be updated.
```

Abdul receives a notification.

Jira's comments support rich content such as code snippets, images, tables and links. 

---

# 26. Comment Threads

Comments should support replies.

```text
Mohammed
We need to change the authentication flow.

    Abdul
    Should we use OAuth or email/password?

        Mohammed
        OAuth for Google, email/password fallback.
```

Threaded discussions should remain attached to the original comment.

---

# 27. Reactions

Comments should support:

```text
👍
❤️
🚀
👀
🎉
```

But reactions should remain secondary to the actual discussion.

---

# 28. History

History is an immutable activity stream.

Example:

```text
Oct 1

Mohammed changed status
To Do → In Progress

Mohammed changed priority
Medium → High

Mohammed assigned the task to Abdul

Abdul changed due date
Oct 5 → Oct 8
```

History must record:

```ts
actorId
workItemId
action
field
oldValue
newValue
timestamp
metadata
```

Do not allow normal users to edit history.

---

# 29. Work Log

Klyro should support time tracking.

Example:

```text
Work Log

Mohammed
2h 30m
Sep 30

Abdul
1h 45m
Oct 1

Total:
4h 15m
```

Add:

```text
+ Log time
```

Dialog:

```text
Time spent
[ 2h 30m ]

Started
[ Sep 30, 10:00 ]

Description
[ Implemented onboarding state ]

[ Save ]
```

Jira uses work logs for recording time spent against work items. 

---

# 30. Right Sidebar

The right side should contain contextual fields.

The first section:

```text
Pinned
```

then:

```text
Details
```

then:

```text
Development
```

then potentially:

```text
Dates
```

depending on screen size.

---

# 31. Pinned Fields

Users should be able to pin important fields.

Example:

```text
Pinned

Assignee
Priority
Due date
Team
```

Users should be able to click a pin icon beside fields.

Example:

```text
Assignee             📌
```

Pinned fields move to:

```text
Pinned Fields
```

This allows different users to prioritize different context.

Jira's current work-item view similarly supports pinning important context fields. 

---

# 32. Details Section

Default fields:

```text
Assignee
Priority
Parent
Due date
Labels
Team
Start date
Reporter
```

Additional Klyro fields can include:

```text
Project
Milestone
Sprint
Story points
Estimate
Goal
Component
Release
Client
Environment
```

---

# 33. Assignee

Click:

```text
Assignee
Mohammed Fareed
```

opens:

```text
Assign work item

Search people...

Mohammed Fareed
Abdul Latif
John Doe

[ Assign to me ]
```

Selecting a person:

1. validates membership
2. changes assignee
3. creates history
4. sends notification
5. updates workload
6. updates project analytics

---

# 34. Priority

Supported default:

```text
Urgent
High
Medium
Low
No priority
```

Priority should be configurable at Space level.

Changing priority generates history.

---

# 35. Parent

Example:

```text
Parent
Website Redesign
```

Clicking opens parent selection.

```text
Search work items
```

Changing parent:

- validates hierarchy
- prevents circular relationships
- updates roadmap
- updates hierarchy
- records activity

---

# 36. Due Date

Click:

```text
Due date
Nov 13, 2026
```

opens date picker.

Features:

- calendar
- clear
- today
- timezone awareness
- optional time
- reminders

Example:

```text
Due:
Nov 13, 2026
4:00 PM
```

---

# 37. Start Date

Same behavior as due date.

Klyro should support:

```text
Start
Due
Duration
```

This allows timeline planning.

---

# 38. Labels

Click:

```text
Labels
None
```

opens multi-select:

```text
onboarding
frontend
backend
urgent
design
bug
```

Allow:

```text
Create new label
```

Labels should be Space-scoped or organization-scoped depending architecture.

---

# 39. Team

Click:

```text
Team
Frontend
```

opens team selector.

Only teams with permission to work in that Space should appear.

A task may optionally belong to multiple contributing teams if Klyro supports cross-team work.

---

# 40. Reporter / Creator

Show:

```text
Reporter
Mohammed Fareed
```

This should normally be immutable after creation unless an administrator changes it.

---

# 41. Development Section

This is extremely important for Klyro.

The development section should connect work to actual software development.

Example:

```text
Development

Repository
klyro-web

Branch
feature/onboarding

Pull Request
#482 Improve onboarding flow

Commits
7

Deployment
Preview

Environment
Production
```

---

# 42. Create Branch

Button:

```text
Create branch
```

opens:

```text
Create branch

Repository
[ klyro-web ▼ ]

Branch name
[ feature/KLY-142-onboarding ]

Base branch
[ main ▼ ]

[ Create branch ]
```

Klyro should generate a sensible default branch name.

Example:

```text
feature/KLY-142-onboarding
```

The branch is associated with:

```text
KLY-142
```

---

# 43. Create Commit

If Klyro's development integration supports commits:

```text
Create commit
```

should not pretend to create a commit if the repository integration cannot actually do so.

For GitHub integration, Klyro can instead provide:

```text
Open repository
Create branch
Create PR
View commits
```

The important part is that the work item understands the relationship.

---

# 44. Pull Request

Once a PR references:

```text
KLY-142
```

Klyro should automatically associate it.

Example:

```text
Pull Request

#482
Design new onboarding flow

● Open

7 commits
2 files changed

[ Open PR ]
```

PR status should update through webhooks.

---

# 45. Deployment

Example:

```text
Deployment

Preview
● Ready

Production
● Live

[ View deployment ]
```

Klyro should connect this to Vercel or other deployment providers.

---

# 46. Automatic Development Linking

If a GitHub PR contains:

```text
KLY-142
```

Klyro should recognize it.

Possible syntax:

```text
KLY-142
```

or:

```text
Fixes KLY-142
```

Then:

```text
PR → KLY-142
```

is automatically created.

---

# 47. Files

The work item should support:

```text
Attachments
```

Example:

```text
Files

onboarding-wireframe.fig
requirements.pdf
screenshot.png
api-contract.json
```

Actions:

```text
Upload
Download
Preview
Rename
Remove
Copy link
```

Files must respect the same work-item permissions.

---

# 48. Meeting Integration

If a meeting is associated with a work item:

```text
Meetings

Onboarding Review
Sep 30, 4:00 PM

Participants: 5

Recording
Transcript
Notes

[ Open meeting ]
```

Meeting outcomes can create:

```text
Action items
```

which become:

```text
KLY-160
KLY-161
KLY-162
```

---

# 49. Chat Integration

A work item can be referenced inside Klyro Chat.

Example:

```text
KLY-142
Design the new onboarding flow
In Progress · Mohammed · High
```

Clicking the card opens the Work Item Detail View.

The work item can also show:

```text
Related conversations
```

Example:

```text
#frontend
12 messages mention KLY-142
```

---

# 50. Roadmap Integration

If the task belongs to a roadmap:

```text
Roadmap

Q4 Onboarding
  ↓
New User Experience
  ↓
KLY-142
```

The work item should display:

```text
Roadmap
Q4 Product Roadmap

Milestone
Onboarding v2
```

Changing the task's dates should update roadmap visualization where appropriate.

---

# 51. Calendar Integration

If the task has:

```text
Start date
Due date
```

it should appear in:

```text
Space Calendar
Project Calendar
Personal Calendar
```

depending on permissions.

---

# 52. Notifications

Every meaningful action can generate notification events.

Examples:

```text
WORK_ITEM_ASSIGNED
WORK_ITEM_STATUS_CHANGED
WORK_ITEM_COMMENTED
WORK_ITEM_MENTIONED
WORK_ITEM_DUE_DATE_CHANGED
WORK_ITEM_PRIORITY_CHANGED
WORK_ITEM_LINKED
WORK_ITEM_BLOCKED
WORK_ITEM_UNBLOCKED
WORK_ITEM_PR_UPDATED
WORK_ITEM_DEPLOYED
WORK_ITEM_COMPLETED
```

Users should control notification preferences.

---

# 53. Automations

Klyro should eventually allow:

```text
When:
Work item moves to Done

Then:
Create release note
```

Or:

```text
When:
PR is merged

Then:
Move KLY-142 to Done
```

Or:

```text
When:
Due date is tomorrow

Then:
Notify assignee
```

---

# 54. AI Context

Klyro AI should understand the entire work item graph.

If I ask:

> "What is blocking this task?"

AI should inspect:

```text
Parent
Dependencies
Linked work
Subtasks
Comments
Development
Meetings
Files
```

and answer from authorized data.

Example:

```text
KLY-142 is currently blocked by KLY-101.

KLY-101 is waiting for the authentication API.

The latest related comment from Abdul says the API should be ready tomorrow.
```

AI should never reveal information the current user cannot access.

---

# 55. Work Item Data Model

I want the backend model to look roughly like:

```ts
WorkItem {
  id: string
  key: string

  organizationId: string
  spaceId: string
  projectId?: string

  typeId: string

  title: string
  description?: RichText

  statusId: string
  priorityId: string

  reporterId: string
  assigneeId?: string

  parentId?: string

  startDate?: Date
  dueDate?: Date

  estimatedHours?: number
  actualHours?: number

  storyPoints?: number

  createdAt: Date
  updatedAt: Date
  completedAt?: Date

  archivedAt?: Date
}
```

---

# 56. Work Item Relationships

```ts
WorkItemRelation {
  id: string

  sourceWorkItemId: string
  targetWorkItemId: string

  type:
    | "blocks"
    | "blocked_by"
    | "relates_to"
    | "duplicates"
    | "duplicated_by"
    | "clones"
    | "cloned_by"
    | "depends_on"
    | "required_by"
    | "implements"
    | "implemented_by"

  createdBy: string
  createdAt: Date
}
```

---

# 57. Subtasks

```ts
WorkItem {
  ...
  parentId?: string
}
```

Do not create a separate unnecessary database structure if the same work-item engine can represent parent-child relationships safely.

---

# 58. Assignees

I want the system to eventually support multiple collaborators:

```ts
WorkItemAssignee {
  workItemId
  userId
  role:
    | "primary"
    | "collaborator"
}
```

UI:

```text
Assignee
Mohammed

Collaborators
Abdul
Sarah
```

---

# 59. Labels

```ts
WorkItemLabel {
  workItemId
  labelId
}
```

---

# 60. Comments

```ts
WorkItemComment {
  id
  workItemId
  authorId
  parentCommentId?
  body
  createdAt
  updatedAt
  deletedAt?
}
```

---

# 61. Activity

```ts
WorkItemActivity {
  id
  workItemId
  organizationId

  actorId

  type

  field?
  oldValue?
  newValue?

  metadata?

  createdAt
}
```

Examples:

```text
STATUS_CHANGED
ASSIGNEE_CHANGED
PRIORITY_CHANGED
TITLE_CHANGED
DESCRIPTION_CHANGED
PARENT_CHANGED
DUE_DATE_CHANGED
LABEL_ADDED
LABEL_REMOVED
COMMENT_CREATED
COMMENT_UPDATED
COMMENT_DELETED
SUBTASK_CREATED
RELATION_CREATED
RELATION_REMOVED
FILE_ATTACHED
BRANCH_CREATED
PR_LINKED
DEPLOYMENT_LINKED
```

---

# 62. Watchers

```ts
WorkItemWatcher {
  workItemId
  userId
  createdAt
}
```

---

# 63. Work Logs

```ts
WorkLog {
  id
  workItemId
  userId

  durationSeconds
  startedAt

  description

  createdAt
  updatedAt
}
```

---

# 64. Development Links

```ts
WorkItemDevelopmentLink {
  id
  workItemId

  provider
  repositoryId?

  branchName?
  pullRequestId?
  commitSha?
  deploymentId?

  createdAt
  updatedAt
}
```

---

# 65. Field Configuration

I want Klyro to eventually allow Space administrators to decide which fields are visible.

Example:

```text
Space Settings
→ Work Items
→ Fields
```

Configuration:

```text
Pinned
Assignee
Priority
Due Date

Visible
Labels
Team
Start Date

Hidden
Story Points
Environment
Component
```

This should not require rebuilding the UI.

The Work Item Detail View should render fields from configuration.

---

# 66. Field Types

The field engine should support:

```text
text
rich_text
number
boolean
date
datetime
user
users
team
teams
label
labels
select
multi_select
status
priority
work_item
work_items
project
space
milestone
release
url
file
```

This gives Klyro the flexibility of an enterprise work-management platform.

---

# 67. Permissions

Every button must have permission logic.

For example:

### Viewer

Can:

```text
View
Comment
Watch
Share
```

### Contributor

Can:

```text
Edit
Comment
Change status
Add files
Create subtasks
Link work
```

### Project Manager

Can:

```text
Move
Change parent
Assign
Change dates
Manage relationships
```

### Space Admin

Can:

```text
Configure fields
Configure workflows
Configure permissions
Archive
Delete
```

### Organization Admin

Can perform organization-level administrative actions.

---

# 68. Never Trust the UI

If the UI hides:

```text
Delete
```

that is not security.

The backend must independently check:

```text
authenticated user
organization membership
Space membership
project access
work-item access
role
specific permission
```

before every operation.

---

# 69. API Structure

Recommended:

```text
GET
/api/v1/work-items/:workItemId
```

```text
PATCH
/api/v1/work-items/:workItemId
```

```text
DELETE
/api/v1/work-items/:workItemId
```

Subtasks:

```text
GET
/api/v1/work-items/:id/subtasks

POST
/api/v1/work-items/:id/subtasks
```

Relations:

```text
GET
/api/v1/work-items/:id/relations

POST
/api/v1/work-items/:id/relations

DELETE
/api/v1/work-items/:id/relations/:relationId
```

Comments:

```text
GET
/api/v1/work-items/:id/comments

POST
/api/v1/work-items/:id/comments
```

Activity:

```text
GET
/api/v1/work-items/:id/activity
```

Watch:

```text
POST
/api/v1/work-items/:id/watch
DELETE
/api/v1/work-items/:id/watch
```

Development:

```text
GET
/api/v1/work-items/:id/development
```

---

# 70. Realtime

If two people have the same work item open:

```text
Mohammed
        ↓
KLY-142
        ↑
Abdul
```

and Mohammed changes:

```text
Priority:
Medium → High
```

Abdul's UI should update without refreshing.

WebSocket events:

```text
WORK_ITEM_UPDATED
WORK_ITEM_STATUS_CHANGED
WORK_ITEM_COMMENT_CREATED
WORK_ITEM_COMMENT_UPDATED
WORK_ITEM_COMMENT_DELETED
WORK_ITEM_ASSIGNEE_CHANGED
WORK_ITEM_RELATION_CREATED
WORK_ITEM_RELATION_REMOVED
WORK_ITEM_FILE_ADDED
WORK_ITEM_ACTIVITY_CREATED
```

---

# 71. Optimistic UI

For low-risk actions:

```text
Assign
Priority
Labels
Status
Dates
```

the interface should update immediately.

Then:

```text
Server confirms
```

If it fails:

```text
Revert
+
Show error
```

Example:

```text
Could not update priority.
Your changes were not saved.
[Retry]
```

---

# 72. Loading State

Opening:

```text
KLY-142
```

should not show an empty white panel.

Use structured skeletons:

```text
Title skeleton

Description skeleton

Subtask skeleton

Activity skeleton

Sidebar field skeletons
```

---

# 73. Empty States

### No description

```text
No description yet.

+ Add description
```

### No subtasks

```text
No subtasks yet.

Break this work into smaller pieces.
[ Add subtask ]
```

### No linked work

```text
No linked work items.

Connect related work or dependencies.
[ Link work ]
```

### No comments

```text
No comments yet.

Start the conversation.
```

---

# 74. Error States

Examples:

```text
Unable to load this work item.

[ Retry ]
```

Permission:

```text
You don't have access to this work item.
```

Deleted:

```text
This work item no longer exists.
```

Archived:

```text
This work item is archived.
[ View ]
```

Conflict:

```text
This work item was updated by someone else.
```

Then:

```text
[ Refresh ]
```

---

# 75. Keyboard Shortcuts

I want Klyro to feel fast for developers.

Potential shortcuts:

```text
Esc
Close

E
Edit

A
Assign

S
Change status

P
Change priority

C
Comment

W
Watch

L
Link work

N
Create subtask

M
Move

?
Show shortcuts
```

Avoid shortcuts that conflict with normal text input.

---

# 76. Navigation Between Work Items

When opened from a list/board:

```text
‹ Previous     KLY-142     Next ›
```

The user should be able to move:

```text
KLY-141
KLY-142
KLY-143
```

without closing the detail view.

This is especially useful when reviewing a board.

---

# 77. Responsive Behavior

### Desktop

Two-column:

```text
Main content
+
Right sidebar
```

### Tablet

Sidebar becomes narrower.

### Mobile

Single column:

```text
Header
Status
Main content
Details
Development
Activity
```

The right sidebar becomes collapsible sections.

---

# 78. URL Behavior

When opening a task:

```text
/spaces/platform/board?workItem=KLY-142
```

or:

```text
/work-items/KLY-142
```

The URL must represent the open state.

This means:

- refresh works
- browser back works
- browser forward works
- deep links work
- sharing works

---

# 79. Browser Back

If I am here:

```text
Space
 ↓
Board
 ↓
KLY-142
```

and press browser back:

```text
KLY-142 closes
```

and I return to:

```text
Board
```

not the previous website.

---

# 80. Search

Global Klyro search should understand:

```text
KLY-142
```

and directly open the work item.

Search should also find:

```text
title
description
comments
labels
assignee
project
team
```

---

# 81. Command Palette

Klyro's command palette should understand:

```text
Open KLY-142
Assign KLY-142 to me
Move KLY-142 to In Review
Add comment to KLY-142
Create subtask for KLY-142
Watch KLY-142
```

---

# 82. Audit Log

Important actions should also enter the organization's audit system.

Example:

```text
Oct 1, 2026 — 16:20

Mohammed Fareed

Changed work item KLY-142

Priority:
Medium → High

IP/device metadata
...
```

This is different from the normal activity feed.

Activity is for work context.

Audit log is for security/compliance.

---

# 83. Automations Must Use Events

Do not build automation by constantly polling the UI.

Example:

```text
STATUS_CHANGED
```

can trigger:

```text
Automation Engine
       ↓
Rule evaluation
       ↓
Action
```

Example:

```text
When KLY-142 becomes Done
        ↓
Check automation
        ↓
Create release note
        ↓
Notify project lead
```

---

# 84. Database Relationships

The overall relationship should look like:

```text
Organization
    │
    └── Space
         │
         ├── Project
         │
         ├── Team
         │
         └── Work Item
               │
               ├── Parent
               ├── Subtasks
               ├── Linked Work
               ├── Comments
               ├── Files
               ├── Activity
               ├── Work Logs
               ├── Watchers
               ├── Development
               ├── Meetings
               ├── Roadmap
               └── Automations
```

---

# 85. Important Difference Between Parent and Linked Work

This must be extremely clear.

### Parent

```text
Website Redesign
      ↓
KLY-142
```

means:

> KLY-142 is structurally part of the parent.

### Linked work

```text
KLY-142
   ↓ blocks
KLY-155
```

means:

> They are separate work items connected by a relationship.

Never mix the two.

---

# 86. Important Difference Between Subtask and Linked Task

Subtask:

```text
KLY-142
 ├── KLY-143
 ├── KLY-144
 └── KLY-145
```

The children are part of the parent.

Linked task:

```text
KLY-142 ───── blocks ───── KLY-155
```

They remain independent.

---

# 87. Completion Logic

A task can be:

```text
Done
```

while its subtasks may still exist, depending on Space workflow rules.

However, Klyro should be able to warn:

```text
2 subtasks are still incomplete.

Are you sure you want to complete this work item?
```

Space administrators can decide whether this is:

```text
Allowed
Warning
Blocked
```

---

# 88. Deletion

Delete must be dangerous and explicit.

```text
Delete work item?

This will permanently remove KLY-142.

Type:
KLY-142

[ Cancel ] [ Delete permanently ]
```

Alternatively, normal users should get:

```text
Archive
```

instead of permanent deletion.

---

# 89. Clone

Klyro should support:

```text
•••
→ Clone
```

Dialog:

```text
Clone work item

New title:
Copy of Design onboarding

Include:

☑ Description
☑ Labels
☑ Assignee
☑ Priority
☐ Comments
☐ Attachments
☐ Subtasks
☐ Linked work

[ Clone ]
```

The cloned task gets a new key.

Jira similarly treats a clone as a separate work item and can optionally include information such as attachments, subtasks, links and comments. 

---

# 90. Move

Move should allow:

```text
Move work item

Current:
Klyro Platform

Destination Space:
[ Website ]

Project:
[ Redesign ]

Parent:
[ ... ]

[ Move ]
```

Before moving:

- verify permissions
- verify compatible work type
- verify workflow
- verify fields
- verify team access
- verify linked resources

---

# 91. Export

Eventually:

```text
Export

PDF
Markdown
CSV
JSON
```

PDF should present a clean work-item report:

```text
KLY-142
Design the new onboarding flow

Status
Assignee
Priority
Dates

Description

Subtasks

Linked Work

Comments

Activity
```

---

# 92. Analytics Integration

Work-item data should feed:

```text
Project analytics
Team workload
Cycle time
Lead time
Completion rate
Blocked time
Work distribution
Velocity
Burndown
```

For example:

```text
KLY-142

Cycle time:
4d 7h

Time blocked:
1d 3h

Actual work:
6h 20m
```

---

# 93. Notifications From the Work Item

Example:

```text
Mohammed assigned KLY-142 to you.

[ Open KLY-142 ]
```

Another:

```text
KLY-142 is due tomorrow.
```

Another:

```text
KLY-142 was moved to In Review.
```

Another:

```text
Your PR #482 linked to KLY-142 was merged.
```

---

# 94. What I Do NOT Want

I don't want:

- fake development buttons
- fake AI
- fake PR information
- fake deployment status
- hard-coded statuses
- hard-coded users
- hard-coded teams
- fake activity
- fake comments
- fake analytics
- UI-only permissions
- buttons that don't work
- unnecessary modal after modal
- excessive configuration
- Jira copied pixel-for-pixel
- GitHub taking over the interface

The interface should be **simple on the surface and powerful underneath**.

---

# 95. The Klyro Difference

This is where I want Klyro to go beyond simply copying Jira.

The work item should connect the entire work lifecycle:

```text
ROADMAP
   ↓
PROJECT
   ↓
WORK ITEM
   ↓
DISCUSSION
   ↓
MEETING
   ↓
TASK
   ↓
BRANCH
   ↓
PULL REQUEST
   ↓
CI
   ↓
DEPLOYMENT
   ↓
RELEASE
   ↓
COMPLETED
```

So when I open:

```text
KLY-142
```

I should be able to understand:

> **Why does this work exist?**

> **Who is working on it?**

> **What needs to happen?**

> **What's blocking it?**

> **What has already happened?**

> **What code is connected to it?**

> **What conversations happened about it?**

> **What meetings discussed it?**

> **What files belong to it?**

> **What deployment contains it?**

> **What remains to be done?**

That is the core of the Klyro Work Item system.

---

# 96. Final UI Structure I Want the Model to Build

The final architecture should effectively be:

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ KLY-142  Design onboarding                    Lock Watch Share ⋯ Expand Close│
├───────────────────────────────────────────────┬──────────────────────────────┤
│                                               │ STATUS                       │
│ Title                                         │ [ In Progress ▼ ]            │
│                                               │                              │
│ Description                                   │ PINNED                       │
│                                               │ Assignee                     │
│ Acceptance Criteria                           │ Priority                     │
│                                               │ Due Date                     │
│ Subtasks                                      │                              │
│                                               │ DETAILS                      │
│ Linked Work                                   │ Parent                       │
│                                               │ Labels                       │
│ Dependencies                                  │ Team                         │
│                                               │ Start Date                   │
│ Files                                         │ Reporter                     │
│                                               │                              │
│ Development                                   │ DEVELOPMENT                  │
│                                               │ Branch                       │
│                                               │ Pull Request                 │
│ Activity                                      │ Deployment                   │
│                                               │                              │
│ All | Comments | History | Work Log           │                              │
│                                               │                              │
│ [ Comment... ]                                │                              │
│                                               │                              │
└───────────────────────────────────────────────┴──────────────────────────────┘
```

And every visible piece must be backed by the real Klyro backend.

---

# 97. Implementation Order

I would have the model build this in this order:

### Phase 1 — Core

```text
Work Item
Title
Description
Status
Assignee
Priority
Dates
Parent
Labels
Team
Reporter
```

### Phase 2 — Relationships

```text
Subtasks
Linked work
Dependencies
```

### Phase 3 — Collaboration

```text
Comments
Threads
Mentions
Reactions
Watchers
Activity
Notifications
```

### Phase 4 — Files

```text
Attachments
Previews
File links
Permissions
```

### Phase 5 — Development

```text
Repositories
Branches
Commits
Pull Requests
Deployments
```

### Phase 6 — Klyro ecosystem

```text
Chat
Meetings
Calendar
Roadmaps
Milestones
```

### Phase 7 — Intelligence

```text
AI
Suggestions
Related work
Summaries
Blocker analysis
Task generation
```

### Phase 8 — Enterprise

```text
Custom fields
Custom workflows
Permissions
Audit logs
Automation
API
Webhooks
SSO
SCIM
Advanced analytics
```

---

## The instruction I would give your coding model

> **Build the Klyro Work Item Detail View as a complete enterprise work-management system, not as a visual recreation of Jira.**
>
> When a user clicks a work-item key, open a persistent detail view containing the work item's identity, title, description, acceptance criteria, subtasks, linked work, dependencies, activity, comments, work logs, files, status, pinned fields, details, team, development connections, meetings, roadmap context and all other configured fields.
>
> Every button and field must have real backend behavior, authorization, persistence, activity logging, notifications and realtime synchronization where appropriate.
>
> Do not hard-code users, statuses, teams, projects or work-item data.
>
> Build the underlying data model and APIs first, then the UI on top of them.
>
> The Work Item Detail View must integrate with Klyro's existing Team ans pace structure
>
> The experience should be inspired by enterprise products such as Jira, but the UI, terminology, workflows and interactions should be designed specifically for Klyro.
>
> **Do not build a fake prototype. Build the actual foundation that the rest of Klyro can depend on.**

This is also why I would make the **Work Item engine a foundational Klyro module**, rather than treating this popup as merely part of the Space UI. Jira's own current model exposes a broad work-item surface—fields, activity, linking, child work, workflows, watchers and actions—so reproducing the *behavioral system* matters much more than reproducing the screenshot. 