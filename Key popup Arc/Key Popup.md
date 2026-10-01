# Klyro Work Item System
## Full UI, Product Flow, AI Assistant & Technical Architecture Specification

This is the specification I would give directly to your coding model.

The objective is **not to reproduce the seeded data from the design image**. The UI should render only real data from Klyro. A newly created task with no subtasks, dependencies, comments, files, meetings, or development connections must show proper empty states rather than fabricated records.

The design is inspired by established work-item patterns such as Jira's separation of description/context fields, configurable fields, workflows, activity, comments, work logs, watchers and linked work, but Klyro should have its own interface and architecture. Jira's current work-item view, for example, separates large description fields from contextual fields and allows field layouts to be configured per Space. 

---

# 1. Product Definition

A **Klyro Work Item** is the central object representing a unit of work.

It is not simply a task row.

It connects:

```text
Organization
   ↓
Space
   ↓
Project
   ↓
Work Item
   ├── Parent
   ├── Subtasks
   ├── Dependencies
   ├── Comments
   ├── Files
   ├── Meetings
   ├── Roadmap
   ├── Activity
   ├── Development
   │    ├── Repository
   │    ├── Branch
   │    ├── Commit
   │    ├── Pull Request
   │    └── Deployment
   ├── Notifications
   ├── Automations
   └── AI Context
```

The Work Item Detail View is the interface through which the user manages this entire context.

---

# 2. Core Principle

The model must build:

```text
Real database
      ↓
Real API
      ↓
Authorization
      ↓
Domain events
      ↓
Notifications
      ↓
Realtime
      ↓
UI
```

Not:

```text
Beautiful UI
      ↓
fake buttons
      ↓
hard-coded data
```

Every button must eventually perform a real operation.

---

# 3. No Seeded/Fake Data

The screenshot is a **UI reference only**.

Do not create:

```text
MFP-2
MFP-3
MFP-4
```

unless those records actually exist.

Do not create fake:

- users
- avatars
- comments
- activity
- PRs
- branches
- deployments
- meetings
- milestones
- dependencies
- files
- AI conversations

If nothing exists, show:

```text
No subtasks yet
+ Add subtask
```

If there are no dependencies:

```text
No dependencies
Connect related work to understand blockers.
+ Add link
```

If GitHub isn't connected:

```text
No development activity

Connect a repository to link branches and pull requests.
[ Connect GitHub ]
```

This is mandatory.

---

# 4. Opening a Work Item

A Work Item can be opened from:

- List
- Board
- Calendar
- Timeline
- Roadmap
- Search
- Global search
- Notifications
- Chat
- Meeting notes
- AI
- Project
- Space
- Direct URL

Example:

```text
KLY-142
```

Clicking it opens:

```text
/work-items/KLY-142
```

or preserves the underlying page state:

```text
/spaces/platform/board?workItem=KLY-142
```

The second approach is preferable when opening from a board/list because closing the modal should return the user to exactly where they were.

---

# 5. Detail View Layout

Desktop:

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ ← →  KLY-142  🔗  [In Progress ▼]    Watch  Share  •••  ⛶  ×              │
├───────────────────────────────────────────────────────────┬──────────────────┤
│                                                           │                  │
│  PROJECT / SPACE CONTEXT                                  │  PINNED FIELDS   │
│                                                           │                  │
│  Work Item Title                                          │  Assignee        │
│                                                           │  Priority        │
│  Description                                              │  Due Date        │
│                                                           │                  │
│  Acceptance Criteria                                      │  DETAILS         │
│                                                           │                  │
│  Subtasks                                                 │  Parent          │
│                                                           │  Labels          │
│  Dependencies                                             │  Start Date      │
│                                                           │  Reporter        │
│  Files                                                    │  Estimate        │
│                                                           │  Milestone       │
│  Development                                              │                  │
│                                                           │  SHARE & ACCESS  │
│  Meetings                                                 │                  │
│                                                           │  AI ASSISTANT    │
│  Roadmap                                                  │                  │
│                                                           │                  │
│  Activity                                                 │                  │
│                                                           │                  │
└───────────────────────────────────────────────────────────┴──────────────────┘
```

The modal should be approximately:

```text
width: 1280–1440px
height: 88–92vh
```

with:

- fixed header
- independently scrollable main content
- independently scrollable sidebar
- responsive mobile layout

---

# 6. Header

The header contains:

```text
Previous
Next
Work Item Key
Copy Link
Status
Watch
Share
More
Expand
Close
```

## Previous / Next

When the Work Item was opened from a collection, allow:

```text
← previous
→ next
```

The ordering comes from the underlying list/board/query.

Do not invent an ordering.

---

# 7. Work Item Key

Example:

```text
KLY-142
```

Click:

```text
Copy work-item link
```

Copied URL:

```text
https://app.klyro.com/work-items/KLY-142
```

The key should also be recognized throughout Klyro.

For example:

```text
Check KLY-142 before merging.
```

should render the work-item reference as clickable.

---

# 8. Work Item Status

The status button:

```text
[ In Progress ▼ ]
```

must use the Space's workflow.

Do not hard-code statuses.

Architecture:

```text
Space
 └── Workflow
      ├── Status
      ├── Status
      ├── Status
      └── Transitions
```

Example:

```text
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

But another Space can have:

```text
Planned
Active
Waiting
Approved
Complete
```

A workflow defines which transitions are possible and can impose rules on who may transition work and under what conditions. 

---

# 9. Transition Flow

User clicks:

```text
In Progress
```

System loads available transitions.

```text
Change status

To Do
In Review
Blocked
Done
```

If a transition requires additional information:

```text
Move to Done

Resolution
[ Completed ▼ ]

Comment
[ Optional ]

[ Cancel ] [ Complete ]
```

Transition process:

```text
User request
 ↓
Authenticate
 ↓
Load Work Item
 ↓
Load workflow
 ↓
Find transition
 ↓
Check permission
 ↓
Run conditions
 ↓
Run validators
 ↓
Update status
 ↓
Run post-actions
 ↓
Create activity
 ↓
Create notification events
 ↓
Emit realtime event
 ↓
Return updated Work Item
```

---

# 10. Watch

The watch icon allows the user to follow a Work Item.

Watching should generate notifications for configured events.

Examples:

```text
Comment added
Status changed
Assignee changed
Due date changed
Priority changed
Mention
Development activity
Deployment
```

Jira's current watcher model similarly sends notifications about changes, comments and transitions and allows watcher management subject to permissions. 

Klyro should add notification granularity:

```text
Watching

☑ Comments
☑ Status changes
☑ Assignment
☑ Due dates
☑ Development
☐ Everything
```

---

# 11. Share

Share should support:

```text
Copy link
Share with people
Share with team
Share in Chat
Share in Meeting
```

For internal sharing:

```text
Person
Permission

Viewer
Commenter
Editor
```

External sharing should be controlled by Organization security policy.

---

# 12. More Menu

The menu:

```text
•••
```

contains:

```text
Edit
Move
Clone
Create subtask
Create linked work
Copy link
Add to favorites
Log work
Archive
Delete
Find field
View activity
```

Development actions:

```text
Create branch
Link branch
Link pull request
```

Administrative actions only where permitted:

```text
Change visibility
View audit trail
```

---

# 13. Expand

The user can turn the modal into a full page.

```text
/work-items/KLY-142
```

The same Work Item component should be reused.

Do not build a separate implementation.

Architecture:

```text
WorkItemDetail
 ├── ModalLayout
 └── FullPageLayout
       ↓
   WorkItemContent
```

---

# 14. Title

Title is inline-editable.

```text
Design team site creation flow
```

Click → input.

Save:

```text
PATCH /work-items/:id
```

Generate:

```text
WORK_ITEM_TITLE_CHANGED
```

Activity:

```text
Mohammed changed the title
```

---

# 15. Context Breadcrumb

Above title:

```text
Klyro Platform / Onboarding / KLY-142
```

Each item is clickable.

For example:

```text
Klyro Platform
    ↓
Onboarding Project
    ↓
KLY-142
```

This helps users understand where the work belongs.

---

# 16. Description

The description is a rich document.

Support:

```text
Paragraphs
Headings
Bold
Italic
Underline
Links
Bullets
Numbered lists
Checklists
Code
Code blocks
Tables
Images
Files
Mentions
Work Item references
```

Architecture:

```text
RichTextEditor
      ↓
Structured document
      ↓
Sanitize
      ↓
API
      ↓
Database
```

Do not use unsafe raw HTML rendering.

---

# 17. Acceptance Criteria

First-class object.

```text
Acceptance Criteria

☐ User can create a Team Site
☐ User can configure permissions
☐ User can invite teammates
☐ User is redirected to the Space
```

Data model:

```ts
AcceptanceCriterion {
  id
  workItemId
  text
  completed
  position
  createdBy
  createdAt
  updatedAt
}
```

Actions:

```text
Create
Edit
Complete
Reopen
Delete
Reorder
```

AI can suggest criteria, but user must approve them.

---

# 18. Subtasks

Subtasks are Work Items with:

```ts
parentId = parentWorkItem.id
```

UI:

```text
Subtasks (0)

No subtasks yet.

[ + Add subtask ]
```

Creating:

```text
Create subtask

Title
Assignee
Priority
Due date

[ Create ]
```

The parent is automatically assigned.

Subtasks appear in:

- parent
- project
- board
- list
- timeline
- calendar
- analytics

---

# 19. Dependency / Linked Work System

This must be a first-class relationship system.

```ts
WorkItemRelation {
  id
  sourceWorkItemId
  targetWorkItemId
  type
  createdBy
  createdAt
}
```

Relationship types:

```text
blocks
blocked_by
depends_on
required_by
relates_to
duplicates
duplicated_by
clones
cloned_by
implements
implemented_by
```

UI:

```text
Dependencies

No dependencies yet.

[ + Add link ]
```

---

# 20. Dependency Flow

Click:

```text
Add link
```

Dialog:

```text
Link work

Relationship
[ Blocks ▼ ]

Work Item
[ Search by key or title ]

[ Link ]
```

Search must respect permissions.

After creation:

```text
KLY-101
Blocks

KLY-108
Depends on
```

The reverse relationship is automatically visible on the other Work Item.

---

# 21. Files

Work Items can contain files.

```text
Files

No files attached.

[ Upload file ]
```

When files exist:

```text
design.fig
2.4 MB

requirements.pdf
840 KB
```

Actions:

```text
Preview
Download
Copy link
Rename
Remove
```

Storage architecture:

```text
Browser
 ↓
Signed upload URL
 ↓
Object Storage
 ↓
File metadata API
 ↓
Database
```

Recommended:

```text
S3 / Cloudflare R2
```

Never expose private bucket credentials to the browser.

---

# 22. Development & Git

The section should only show actual connected data.

```text
Development & Git

Repository
klyro-web

Branch
feature/KLY-142-onboarding

Pull Request
#482

Commits
7

Deployment
Preview
```

If nothing exists:

```text
No development activity.

[ Connect repository ]
[ Link branch / PR ]
```

---

# 23. GitHub Architecture

```text
GitHub
   ↓
OAuth App / GitHub App
   ↓
Klyro Integration
   ↓
Webhook Receiver
   ↓
Event Queue
   ↓
Development Service
   ↓
Work Item
```

GitHub events:

```text
branch created
commit pushed
PR opened
PR updated
PR merged
PR closed
review requested
review approved
```

Klyro can associate a Work Item when the key appears in:

```text
branch name
commit message
PR title
PR description
```

Example:

```text
feature/KLY-142-onboarding
```

---

# 24. Deployment Architecture

For Vercel:

```text
Vercel
 ↓
Webhook
 ↓
Klyro Webhook Receiver
 ↓
Deployment Service
 ↓
Work Item
```

The Work Item can show:

```text
Preview
Ready

Production
Live
```

Only show actual deployment information.

---

# 25. Meetings

Add a real meeting relationship:

```text
Meetings

No meetings connected.

[ Schedule meeting ]
[ Link meeting ]
```

Existing:

```text
Onboarding Review
Oct 4 · 16:00
5 participants
```

Meeting object:

```ts
Meeting {
  id
  organizationId
  spaceId?
  projectId?
  workItemId?
  title
  description
  startAt
  endAt
  status
  provider
  roomId
}
```

---

# 26. Meeting → Work Item

During a meeting:

```text
Create action item
```

creates:

```text
KLY-155
Update authentication API
```

The new Work Item automatically references:

```text
Source meeting:
Onboarding Review
```

The original meeting shows:

```text
Action Items
KLY-155
KLY-156
```

This is one of Klyro's major differentiators.

---

# 27. Roadmap

If the Work Item is attached to a roadmap:

```text
Roadmap

Q4 Product Roadmap
   ↓
Onboarding v2
   ↓
KLY-142
```

The Work Item can display:

```text
Goal
Milestone
Roadmap
Target date
Progress
```

Changes to relevant dates should update the roadmap.

---

# 28. Activity

Activity is a permanent contextual history.

Tabs:

```text
All
Comments
History
Work Log
```

This follows a proven model where comments, field changes and time logs can be filtered while still being viewed together. 

---

# 29. Comment Architecture

```ts
WorkItemComment {
  id
  workItemId
  authorId
  parentId?
  body
  createdAt
  updatedAt
  deletedAt?
}
```

Support:

```text
comments
replies
mentions
reactions
attachments
editing
deletion
copy link
```

Comments must be permission-aware.

---

# 30. Mentions

User types:

```text
@Mohammed
```

Klyro searches members.

Selecting:

```text
@Mohammed Fareed
```

stores:

```ts
Mention {
  commentId
  userId
}
```

Then:

```text
Notification
MENTION
```

is generated.

---

# 31. Comment Reactions

```text
👍
❤️
🚀
👀
🎉
```

Data:

```ts
CommentReaction {
  commentId
  userId
  emoji
}
```

Unique constraint:

```text
(commentId, userId, emoji)
```

---

# 32. History

Every mutation generates an immutable activity record.

Example:

```text
STATUS_CHANGED
ASSIGNEE_CHANGED
PRIORITY_CHANGED
TITLE_CHANGED
DESCRIPTION_CHANGED
LABEL_ADDED
LABEL_REMOVED
DUE_DATE_CHANGED
PARENT_CHANGED
MILESTONE_CHANGED
SUBTASK_CREATED
RELATION_CREATED
FILE_ADDED
PR_LINKED
MEETING_LINKED
```

Structure:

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

---

# 33. Work Log

```ts
WorkLog {
  id
  workItemId
  userId
  durationSeconds
  startedAt
  description
  createdAt
}
```

UI:

```text
Work Log

No time logged yet.

[ Log time ]
```

---

# 34. Right Sidebar

The sidebar is contextual metadata.

## Pinned Fields

```text
PINNED FIELDS

Assignee
Priority
Due date
```

The user can pin/unpin fields.

Pinned configuration should be per user:

```ts
UserWorkItemFieldPreference {
  userId
  spaceId?
  workTypeId?
  fieldId
  pinned
  position
}
```

---

# 35. Details

Default:

```text
Assignee
Priority
Parent
Labels
Start date
Due date
Reporter
Estimate
Milestone
```

The architecture must support additional fields later.

Jira's current model similarly supports configurable fields and field layouts rather than requiring every work item to display exactly the same information. 

---

# 36. Custom Fields

Klyro should eventually support:

```text
Text
Number
Date
DateTime
User
Users
Team
Teams
Select
Multi-select
Label
Labels
URL
Boolean
Work Item
Work Items
Project
Milestone
Release
```

Architecture:

```ts
CustomField {
  id
  organizationId
  name
  type
  description
  config
}
```

Values:

```ts
WorkItemCustomFieldValue {
  workItemId
  fieldId
  value
}
```

---

# 37. Field Configuration

Space administrators can configure:

```text
Visible fields
Required fields
Editable fields
Pinned fields
Field order
```

Example:

```text
Software Development Space

Required:
Assignee
Priority

Optional:
Story Points
Environment
Release

Hidden:
Client
Vendor
```

The backend must enforce required fields and permissions, not just the frontend.

---

# 38. Assignee

Click:

```text
Unassigned
```

opens:

```text
Assign

Search people...

Mohammed Fareed
Abdul Latif
Sarah Ahmed

[ Assign to me ]
```

Only eligible members appear.

Assignment produces:

```text
WORK_ITEM_ASSIGNED
```

and notification:

```text
You were assigned KLY-142.
```

---

# 39. Priority

Default:

```text
Urgent
High
Medium
Low
No Priority
```

Space administrators can configure priorities.

---

# 40. Parent

Parent relationship must support hierarchy.

Example:

```text
Epic
 ↓
Feature
 ↓
Task
 ↓
Subtask
```

The allowed hierarchy comes from Space configuration.

Prevent:

```text
self-parent
circular parent
invalid type
cross-organization parent
unauthorized parent
```

---

# 41. Labels

Labels should support:

```text
Search
Create
Add
Remove
Filter
```

Labels can be used by:

- boards
- saved views
- search
- analytics
- AI
- automations

---

# 42. Dates

Support:

```text
Start Date
Due Date
Optional time
Timezone
```

Date changes should update:

- calendar
- timeline
- roadmap
- notifications
- analytics

---

# 43. Estimate

Support:

```text
Hours
Days
Story points
```

depending on Space configuration.

---

# 44. Milestone

Milestone relationship:

```text
Work Item
   ↓
Milestone
   ↓
Roadmap
```

A milestone should aggregate Work Items and calculate progress.

---

# 45. AI Assistant

This is where I would make Klyro substantially different.

The AI should not be a generic chatbot floating beside the task.

It should be a **Work Item-aware AI Assistant**.

---

# 46. AI Assistant UI

Place it at the bottom of the right sidebar:

```text
┌───────────────────────────────┐
│ ✦ Klyro AI Assistant          │
│                               │
│ Ask anything about this task. │
│                               │
│ [ Improve description ]       │
│ [ Suggest subtasks ]          │
│ [ Find related work ]         │
│ [ Identify blockers ]         │
│ [ Summarize updates ]         │
│                               │
│ ┌───────────────────────────┐ │
│ │ Ask about this work item │ │
│ └───────────────────────────┘ │
│                         [↑]   │
└───────────────────────────────┘
```

---

# 47. AI Assistant Context

When opened, AI receives authorized context from:

```text
Current Work Item
      ↓
Parent
      ↓
Subtasks
      ↓
Dependencies
      ↓
Linked Work
      ↓
Comments
      ↓
Activity
      ↓
Files
      ↓
Meetings
      ↓
Roadmap
      ↓
Development
```

But only information the user is authorized to access.

---

# 48. AI Questions

User:

> What is blocking this task?

AI:

```text
This task currently has one blocking dependency:

KLY-101 — Authentication API

It is marked "In Progress".

The latest related activity indicates that the API work is still underway.
```

---

# 49. AI Task Summary

User:

> Summarize this task.

AI:

```text
KLY-142 is implementing the Team Site creation flow.

Current status:
In Progress

Assignee:
Mohammed

Progress:
3 of 5 acceptance criteria completed.

Open dependencies:
1

Remaining work:
- Permission configuration
- Invitation flow

No production deployment is currently linked.
```

The assistant should cite/link the actual Klyro objects it used.

---

# 50. AI Suggested Subtasks

User:

> Suggest subtasks.

AI generates:

```text
Suggested subtasks

1. Design team creation form
2. Implement organization creation API
3. Implement member invitation flow
4. Add permission configuration
5. Add onboarding completion redirect
```

Buttons:

```text
[ Create all ]
[ Create selected ]
[ Edit ]
[ Cancel ]
```

AI must **not automatically create them** without confirmation.

---

# 51. AI Acceptance Criteria

User:

> Generate acceptance criteria.

AI:

```text
Suggested criteria:

☐ User can create a Team Site.
☐ Organization is created correctly.
☐ Creator becomes Organization Owner.
☐ First Space is created.
☐ Invitations can be sent.
☐ User is redirected to the new Space.
```

Then:

```text
[ Add selected ]
```

---

# 52. AI Related Work

User:

> Find related work.

AI searches:

```text
Work Items
Projects
Roadmaps
Meetings
Comments
Files
```

Results:

```text
KLY-101 Authentication API
KLY-117 Organization onboarding
KLY-129 Invitation system
```

Each result is clickable.

---

# 53. AI Blocker Detection

AI can analyze:

```text
Dependencies
Statuses
Comments
Dates
PRs
Meetings
Activity
```

and produce:

```text
Potential blockers

1. KLY-101 is still In Progress.
2. The PR has not received required review.
3. The due date is tomorrow.
```

Important wording:

> **Potential blockers**

not definitive claims unless supported by actual state.

---

# 54. AI "Improve Task"

The AI can inspect:

```text
Title
Description
Acceptance criteria
Subtasks
```

and suggest improvements.

Example:

```text
Current title:
Build onboarding

Suggested:
Implement Team Site creation onboarding flow
```

User decides whether to apply.

---

# 55. AI Action Confirmation

Any mutation must have a confirmation boundary.

AI can:

```text
Suggest
Analyze
Summarize
Find
Draft
```

Without confirmation.

AI must ask before:

```text
Creating tasks
Changing status
Changing assignee
Changing priority
Editing description
Deleting anything
Sending messages
Scheduling meetings
Creating external integrations
```

---

# 56. AI Architecture

Do not couple the AI directly to the UI.

```text
UI
 ↓
AI API
 ↓
AI Orchestrator
 ↓
Permission Resolver
 ↓
Context Builder
 ↓
Tool Registry
 ↓
LLM Provider
 ↓
Structured Response
 ↓
UI
```

---

# 57. AI Tools

The assistant should have controlled tools such as:

```text
get_work_item
get_subtasks
get_dependencies
get_related_work
get_activity
get_comments
get_files
get_meetings
get_development
search_work_items
search_projects
search_roadmaps
create_subtask
create_comment
update_work_item
create_link
```

Mutation tools require explicit confirmation.

---

# 58. AI Permission Model

Before any tool:

```text
AI request
 ↓
Current user
 ↓
Organization authorization
 ↓
Space authorization
 ↓
Work Item authorization
 ↓
Tool authorization
 ↓
Execute
```

The AI must never bypass Klyro permissions.

For example:

```text
User cannot view private Space B.
```

AI cannot retrieve Space B.

---

# 59. AI Context Budget

Do not send the entire organization to the LLM.

Use progressive context:

```text
Level 1
Current Work Item

Level 2
Direct relationships

Level 3
Relevant activity/comments

Level 4
Search results

Level 5
Files/meetings/development
```

Retrieve only what is relevant.

---

# 60. AI Audit

AI actions should be recorded.

```ts
AIAssistantRun {
  id
  userId
  organizationId
  workItemId?
  prompt
  toolCalls
  result
  model
  createdAt
}
```

For privacy/security, consider storing a minimized audit representation rather than unnecessarily retaining full sensitive prompts/results forever.

---

# 61. AI Error Handling

If AI cannot determine something:

```text
I couldn't determine the blocker from the information available to you.
```

Not:

```text
There is definitely a blocker.
```

If information is missing:

```text
I don't have enough information to determine whether this task is blocked.
```

---

# 62. Notification Architecture

Every major action produces a domain event.

Example:

```text
WORK_ITEM_UPDATED
```

Then:

```text
Event Bus
 ├── Activity Service
 ├── Notification Service
 ├── Automation Engine
 ├── Realtime Service
 ├── Search Indexer
 └── AI Context Indexer
```

This prevents the Work Item controller from becoming a giant monolith.

---

# 63. Domain Events

Examples:

```text
WORK_ITEM_CREATED
WORK_ITEM_UPDATED
WORK_ITEM_DELETED
WORK_ITEM_ARCHIVED

WORK_ITEM_STATUS_CHANGED
WORK_ITEM_ASSIGNED
WORK_ITEM_PRIORITY_CHANGED
WORK_ITEM_DUE_DATE_CHANGED

SUBTASK_CREATED
SUBTASK_COMPLETED

WORK_ITEM_LINKED
WORK_ITEM_UNLINKED

COMMENT_CREATED
COMMENT_UPDATED
COMMENT_DELETED

FILE_ATTACHED
FILE_REMOVED

WORK_LOG_CREATED

BRANCH_LINKED
COMMIT_LINKED
PR_LINKED
DEPLOYMENT_LINKED

MEETING_LINKED
ROADMAP_LINKED

WATCHER_ADDED
WATCHER_REMOVED
```

---

# 64. Realtime Architecture

Use your existing Klyro realtime infrastructure.

```text
API
 ↓
Domain Event
 ↓
Event Bus
 ↓
Realtime Gateway
 ↓
WebSocket
 ↓
Connected clients
```

Example:

```text
Mohammed changes priority
        ↓
PATCH /work-items/KLY-142
        ↓
Database
        ↓
WORK_ITEM_PRIORITY_CHANGED
        ↓
Realtime
        ↓
Abdul's browser
        ↓
Priority changes from Medium → High
```

No refresh.

---

# 65. Optimistic UI

Use optimistic updates for safe operations:

```text
Priority
Labels
Assignee
Watch
Status
```

But rollback if server rejects.

Example:

```text
User clicks High

UI immediately shows High

Server:
403 Forbidden

UI:
reverts to previous value

Toast:
You don't have permission to change this field.
```

---

# 66. API Architecture

Recommended REST endpoints:

```text
GET    /api/v1/work-items/:id
PATCH  /api/v1/work-items/:id
DELETE /api/v1/work-items/:id
```

Subtasks:

```text
GET  /api/v1/work-items/:id/subtasks
POST /api/v1/work-items/:id/subtasks
```

Relations:

```text
GET    /api/v1/work-items/:id/relations
POST   /api/v1/work-items/:id/relations
DELETE /api/v1/work-items/:id/relations/:relationId
```

Comments:

```text
GET  /api/v1/work-items/:id/comments
POST /api/v1/work-items/:id/comments
```

Activity:

```text
GET /api/v1/work-items/:id/activity
```

Watchers:

```text
POST   /api/v1/work-items/:id/watch
DELETE /api/v1/work-items/:id/watch
```

Files:

```text
GET  /api/v1/work-items/:id/files
POST /api/v1/work-items/:id/files/presign
```

Development:

```text
GET /api/v1/work-items/:id/development
```

AI:

```text
POST /api/v1/work-items/:id/ai
```

---

# 67. Better API Pattern for Mutations

Rather than having one enormous update endpoint handle everything, domain-specific endpoints can be used where behavior is complex.

For example:

```text
POST /work-items/:id/transitions
POST /work-items/:id/assign
POST /work-items/:id/watch
POST /work-items/:id/relations
POST /work-items/:id/subtasks
POST /work-items/:id/worklogs
```

This makes authorization, validation and audit behavior clearer.

---

# 68. Database Architecture

Core:

```text
work_items
work_item_types
work_item_statuses
work_item_priorities
work_item_relations
work_item_assignees
work_item_labels
work_item_acceptance_criteria
work_item_comments
work_item_comment_reactions
work_item_watchers
work_item_activity
work_item_work_logs
work_item_files
work_item_development_links
work_item_meetings
work_item_roadmaps
```

Configuration:

```text
workflows
workflow_statuses
workflow_transitions
workflow_transition_rules

custom_fields
custom_field_options
work_item_custom_field_values

field_configurations
field_configuration_items
```

---

# 69. Work Item Table

```ts
WorkItem {
  id: string
  key: string

  organizationId: string
  spaceId: string
  projectId?: string

  typeId: string
  statusId: string
  priorityId: string

  parentId?: string

  title: string
  description?: Json

  reporterId: string
  assigneeId?: string

  startDate?: Date
  dueDate?: Date

  estimateMinutes?: number

  milestoneId?: string

  createdBy: string
  createdAt: Date
  updatedAt: Date
  completedAt?: Date
  archivedAt?: Date
}
```

---

# 70. Work Item Security

Every request must verify:

```text
Authenticated
 ↓
Organization membership
 ↓
Space membership/access
 ↓
Project access
 ↓
Work Item visibility
 ↓
Specific permission
```

Never assume:

```text
"I know the work-item ID, therefore I can access it."
```

---

# 71. Organization Isolation

A Work Item from:

```text
Organization A
```

must never be retrievable by:

```text
Organization B
```

even if the user knows its ID.

Use organization scoping throughout queries.

---

# 72. Search

Work Items must be searchable by:

```text
key
title
description
labels
assignee
reporter
status
priority
project
team
milestone
```

Search:

```text
KLY-142
```

must immediately locate it.

---

# 73. Command Palette

Support:

```text
Open KLY-142
Assign KLY-142 to me
Move KLY-142 to In Review
Watch KLY-142
Create subtask for KLY-142
Comment on KLY-142
```

This is particularly useful for developers.

---

# 74. Keyboard Shortcuts

Suggested:

```text
Esc       Close
E         Edit
A         Assign
S         Status
P         Priority
C         Comment
W         Watch
L         Link
N         New subtask
M         Move
?         Shortcuts
```

Never trigger shortcuts while the user is typing inside an input/editor.

---

# 75. Work Item URL State

Opening from Board:

```text
/spaces/platform/board?workItem=KLY-142
```

Opening directly:

```text
/work-items/KLY-142
```

Browser refresh must preserve the Work Item.

Browser back should close the modal when appropriate.

---

# 76. Mobile

Desktop:

```text
Main content | Sidebar
```

Mobile:

```text
Header
Title
Status
Description
Acceptance Criteria
Subtasks
Dependencies
Files
Development
Activity
Details
AI
```

Sidebar fields become collapsible sections.

---

# 77. Empty-State Philosophy

Every section must have a meaningful state.

### No subtasks

```text
No subtasks yet.

Break this work into smaller pieces.

[ Add subtask ]
```

### No dependencies

```text
No dependencies.

Connect related work to identify blockers.

[ Add link ]
```

### No files

```text
No files attached.

[ Upload file ]
```

### No meetings

```text
No meetings connected.

[ Schedule meeting ]
```

### No development

```text
No development activity.

[ Connect GitHub ]
```

### No comments

```text
No comments yet.

Start the conversation.
```

---

# 78. Error State

Example:

```text
Unable to load work item.

The work item may have been deleted or you may no longer have access.

[ Retry ]
```

Field update failure:

```text
Couldn't update the assignee.

[ Retry ]
```

AI failure:

```text
Klyro AI couldn't complete that request.

[ Try again ]
```

---

# 79. Loading State

Skeletons are permitted only while the request is genuinely pending.

Do not display:

```text
Loading subtasks...
```

forever.

State machine:

```text
idle
 ↓
loading
 ↓
success
```

or:

```text
loading
 ↓
empty
```

or:

```text
loading
 ↓
error
```

---

# 80. Component Architecture

Frontend:

```text
components/work-items/
│
├── WorkItemDetail/
│   ├── WorkItemDetail.tsx
│   ├── WorkItemHeader.tsx
│   ├── WorkItemTitle.tsx
│   ├── WorkItemStatus.tsx
│   ├── WorkItemDescription.tsx
│   ├── AcceptanceCriteria.tsx
│   ├── Subtasks.tsx
│   ├── Dependencies.tsx
│   ├── Files.tsx
│   ├── Development.tsx
│   ├── Meetings.tsx
│   ├── RoadmapContext.tsx
│   ├── Activity.tsx
│   ├── Comments.tsx
│   ├── History.tsx
│   ├── WorkLog.tsx
│   ├── WorkItemSidebar.tsx
│   ├── PinnedFields.tsx
│   ├── WorkItemDetails.tsx
│   ├── SharePermissions.tsx
│   └── AIWorkItemAssistant.tsx
│
├── WorkItemDialogs/
│   ├── CreateSubtaskDialog.tsx
│   ├── LinkWorkDialog.tsx
│   ├── MoveWorkItemDialog.tsx
│   ├── CloneWorkItemDialog.tsx
│   ├── DeleteWorkItemDialog.tsx
│   ├── LogWorkDialog.tsx
│   └── ShareWorkItemDialog.tsx
│
└── WorkItemFields/
    ├── UserField.tsx
    ├── PriorityField.tsx
    ├── DateField.tsx
    ├── LabelField.tsx
    ├── TeamField.tsx
    └── MilestoneField.tsx
```

---

# 81. Backend Architecture

Use separate domain modules.

```text
apps/api/
│
├── modules/
│   ├── work-items/
│   ├── workflows/
│   ├── comments/
│   ├── files/
│   ├── development/
│   ├── meetings/
│   ├── roadmaps/
│   ├── notifications/
│   ├── automations/
│   ├── activity/
│   └── ai/
```

Do not put everything inside:

```text
WorkItemController
```

---

# 82. Work Item Service

Responsibilities:

```text
create
get
update
archive
delete
clone
move
transition
assign
link
unlink
```

But it should delegate:

```text
NotificationService
ActivityService
AutomationService
RealtimeService
SearchService
```

rather than implementing those systems itself.

---

# 83. Event Architecture

Example:

```text
PATCH /work-items/KLY-142
       ↓
WorkItemService
       ↓
Database transaction
       ↓
Outbox event
       ↓
WORK_ITEM_UPDATED
       ↓
Event Bus
```

Consumers:

```text
Activity
Notifications
Realtime
Automation
Search
AI indexing
Analytics
```

Use an outbox pattern so database changes and emitted events don't become inconsistent.

---

# 84. Background Workers

Workers handle:

```text
Notification delivery
Search indexing
AI indexing
GitHub synchronization
Deployment synchronization
File processing
Email
Automation
Analytics
```

Do not perform expensive work directly inside the HTTP request.

---

# 85. Realtime

WebSocket/Socket.IO:

```text
/work-items/:id
```

Users currently viewing a Work Item can subscribe to that Work Item's channel.

Events:

```text
work_item.updated
work_item.status_changed
comment.created
comment.updated
activity.created
subtask.created
relation.created
file.created
development.updated
```

---

# 86. AI Service Architecture

```text
packages/ai/
│
├── orchestrator
├── context
├── permissions
├── tools
├── providers
│   ├── openai
│   └── ...
├── prompts
└── schemas
```

The provider should be replaceable.

Do not hard-wire Work Item UI directly to a single model provider.

---

# 87. AI Tool Security

Every tool receives:

```ts
{
  userId,
  organizationId,
  workItemId,
  permissionContext
}
```

Before executing:

```text
authorize()
```

Then:

```text
execute()
```

No AI tool gets unrestricted database access.

---

# 88. AI Structured Responses

Prefer structured responses:

```ts
{
  type: "suggestion",
  title: "...",
  description: "...",
  changes: [...]
}
```

rather than blindly injecting model-generated HTML into the interface.

---

# 89. AI Citations / Context References

When AI says:

> KLY-101 is blocking this task.

make:

```text
KLY-101
```

clickable.

When it refers to a meeting:

```text
Onboarding Review
```

make it clickable.

AI becomes part of Klyro's graph rather than a detached chatbot.

---

# 90. Klyro AI Assistant Modes

The assistant can eventually support:

```text
Ask
Analyze
Improve
Plan
Summarize
Search
Execute
```

### Ask

Answer questions.

### Analyze

Find blockers, risks, dependencies.

### Improve

Improve description/criteria.

### Plan

Suggest subtasks/order.

### Summarize

Summarize comments/activity/meetings.

### Search

Find related Klyro information.

### Execute

Perform approved actions.

---

# 91. AI Context Graph

This is where Klyro can become much more powerful.

```text
                    ┌── Meeting
                    │
                    ├── Chat
                    │
Roadmap ── Project ─┼── Work Item ── PR
                    │
                    ├── Files
                    │
                    ├── Dependencies
                    │
                    └── Team
```

The AI can traverse this graph based on the user's request.

---

# 92. Example End-to-End Flow

User creates:

```text
KLY-142
Implement Team Site creation
```

Then:

```text
1. User assigns Mohammed
       ↓
2. Activity generated
       ↓
3. Mohammed notified
       ↓
4. User creates 4 acceptance criteria
       ↓
5. User creates 3 subtasks
       ↓
6. User links KLY-101 as dependency
       ↓
7. User connects GitHub
       ↓
8. Creates branch
       ↓
9. Opens PR
       ↓
10. PR webhook arrives
       ↓
11. Klyro links PR
       ↓
12. CI/deployment occurs
       ↓
13. Deployment appears
       ↓
14. Meeting discusses task
       ↓
15. Meeting action item creates KLY-155
       ↓
16. PR merges
       ↓
17. Automation moves KLY-142 to Done
       ↓
18. Activity records everything
       ↓
19. AI can summarize the complete lifecycle
```

That is the behavior I want.

---

# 93. What the User Sees When There Is No Data

A brand-new Work Item should look roughly like:

```text
┌───────────────────────────────────────────────────────────┬──────────────────┐
│ KLY-1   [To Do ▼]                 Watch  Share  •••  ×   │                  │
├───────────────────────────────────────────────────────────┼──────────────────┤
│                                                           │ PINNED FIELDS    │
│ Create your first task                                    │                  │
│                                                           │ Assignee         │
│ Description                                               │ Unassigned       │
│                                                           │                  │
│ Add a description...                                      │ Priority         │
│                                                           │ Medium           │
│                                                           │                  │
│ Acceptance Criteria                                       │ DETAILS          │
│ No acceptance criteria yet.                               │                  │
│ + Add criterion                                           │ Parent           │
│                                                           │ None             │
│ Subtasks (0)                                              │ Labels           │
│ No subtasks yet.                                          │ None             │
│ + Add subtask                                             │                  │
│                                                           │ Start date       │
│ Dependencies (0)                                          │ —                │
│ No dependencies yet.                                     │                  │
│ + Add link                                                │ Due date         │
│                                                           │ —                │
│ Files                                                     │ Reporter         │
│ No files attached.                                       │ Mohammed         │
│ + Upload                                                  │                  │
│                                                           │ AI ASSISTANT     │
│ Development & Git                                        │ ✦ Klyro AI       │
│ No development activity.                                 │                  │
│ + Connect GitHub                                          │ [Improve task]   │
│                                                           │ [Suggest tasks]  │
│ Activity                                                  │ [Ask AI...]      │
│ All · Comments · History · Work Log                       │                  │
│                                                           │                  │
│ No activity yet.                                          │                  │
└───────────────────────────────────────────────────────────┴──────────────────┘
```

**This is the state your model should build first.**

Then every piece progressively fills with real information.

---

# 94. The Architecture in One Diagram

```text
                         KLYRO
                           │
                    ┌──────▼──────┐
                    │ Work Item   │
                    │ Domain      │
                    └──────┬──────┘
                           │
       ┌───────────────────┼────────────────────┐
       │                   │                    │
       ▼                   ▼                    ▼
   Workflow           Relationships         Fields
       │                   │                    │
       │             ┌─────┼─────┐        Custom Fields
       │             │     │     │
       │          Parent  Links  Subtasks
       │
       ▼
    Activity
       │
 ┌─────┼────────┬───────────┐
 ▼     ▼        ▼           ▼
Comments Files  Worklog   Watchers
 │
 ▼
Notifications
 │
 ▼
Realtime
 │
 ▼
Connected Clients


Development
     │
 ┌───┼────┬──────────┐
 ▼   ▼    ▼          ▼
Git Branch PR      Deployment


Collaboration
     │
 ┌───┼───────────┐
 ▼   ▼           ▼
Chat Meetings   Files


Planning
     │
 ┌───┼─────────┐
 ▼   ▼         ▼
Project Roadmap Milestone


AI
 │
 ▼
Context Builder
 │
 ▼
Permission Engine
 │
 ▼
AI Tools
 │
 ├── Analyze
 ├── Search
 ├── Suggest
 ├── Summarize
 └── Execute with confirmation
```

---

# 95. Implementation Phases

Do **not** have the coding model attempt everything in one frontend pass.

### Phase 1 — Domain foundation

Build:

```text
WorkItem
WorkItemType
Status
Priority
Project
Space
Parent
```

### Phase 2 — Detail UI

Build:

```text
Header
Title
Description
Sidebar
Inline fields
Status
```

### Phase 3 — Hierarchy

Build:

```text
Acceptance criteria
Subtasks
Parent
Dependencies
Linked work
```

### Phase 4 — Collaboration

Build:

```text
Comments
Replies
Mentions
Reactions
Activity
History
Work logs
Watchers
```

### Phase 5 — Files

Build:

```text
Attachments
Object storage
Permissions
Previews
```

### Phase 6 — Development

Build:

```text
GitHub
Repositories
Branches
PRs
Commits
Deployments
Webhooks
```

### Phase 7 — Klyro ecosystem

Build:

```text
Meetings
Chat
Roadmap
Calendar
Milestones
```

### Phase 8 — AI

Build:

```text
AI Assistant
Context engine
Search
Suggestions
Task planning
Blocker analysis
Summaries
Approved actions
```

### Phase 9 — Enterprise

Build:

```text
Custom fields
Workflow configuration
Permissions
Audit logs
Automation
API
Webhooks
SSO
SCIM
Analytics
```

---

# 96. Definition of Done

The Work Item feature is **not complete** when the screenshot looks good.

It is complete when:

- [ ] Work Items are real database records
- [ ] Work Item keys are unique
- [ ] Title is editable
- [ ] Description is editable
- [ ] Acceptance criteria work
- [ ] Status uses the real workflow
- [ ] Status transitions enforce permissions/rules
- [ ] Assignee works
- [ ] Priority works
- [ ] Parent works
- [ ] Labels work
- [ ] Dates work
- [ ] Estimates work
- [ ] Milestones work
- [ ] Subtasks work
- [ ] Dependencies work
- [ ] Linked Work works
- [ ] Comments work
- [ ] Comment replies work
- [ ] Mentions work
- [ ] Reactions work
- [ ] History works
- [ ] Work logs work
- [ ] Watchers work
- [ ] Files work
- [ ] Development links work
- [ ] GitHub integration works when connected
- [ ] PRs are synchronized
- [ ] Deployments are synchronized
- [ ] Meetings can be linked
- [ ] Roadmaps can be linked
- [ ] Notifications work
- [ ] Realtime updates work
- [ ] Search finds Work Items
- [ ] Permissions are enforced server-side
- [ ] Audit events exist
- [ ] AI understands the Work Item
- [ ] AI respects permissions
- [ ] AI suggestions require confirmation before mutation
- [ ] No seeded data exists
- [ ] No fake activity exists
- [ ] No fake development data exists
- [ ] Empty states work
- [ ] Loading states work
- [ ] Error states work
- [ ] Modal deep-linking works
- [ ] Browser back/forward works
- [ ] Full-page mode works
- [ ] Mobile layout works

---