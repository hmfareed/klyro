Yes — I understand exactly what you mean.

You **do not** want Klyro to ship with one hardcoded roadmap that looks like the generated image. You want the image to represent the **capability of the roadmap editor**: users should be able to use the tools on the left to independently construct a roadmap with the same kinds of visual elements — colored phases, cards, icons, avatars, dates, progress, connectors, milestones, metrics, titles, etc. — while Klyro automatically connects those visual objects to the actual project data.

The key architectural idea should be:

> **The roadmap is a visual composition of real Klyro objects, not just a drawing.**

Below is the full specification.

---

# Klyro Visual Roadmap System

## 1. What the roadmap actually is

A Klyro roadmap should have **three layers**:

```text
┌─────────────────────────────────────────────────────────┐
│  1. ROADMAP DOCUMENT                                    │
│                                                         │
│  Title, description, owner, settings, permissions       │
├─────────────────────────────────────────────────────────┤
│  2. VISUAL CANVAS                                       │
│                                                         │
│  Shapes, cards, text, lines, connectors, frames,        │
│  dates, milestones, images, notes, metrics, etc.        │
├─────────────────────────────────────────────────────────┤
│  3. KLYRO DATA                                          │
│                                                         │
│  Projects, tasks, users, teams, milestones, releases,   │
│  statuses, priorities, progress, dependencies, etc.    │
└─────────────────────────────────────────────────────────┘
```

For example, a visual card:

```text
┌───────────────────────────────┐
│ 📄 Research & Planning        │
│ KLY-101                       │
│                               │
│ ● Done                        │
│ 👤 Sarah                      │
│ Apr 1 — Apr 10                │
└───────────────────────────────┘
```

should **not** simply contain text saying:

```text
Sarah
Done
Apr 1
```

Instead, the card references:

```ts
taskId: "task_123"
```

Klyro retrieves:

```text
Task
 ├── title
 ├── key
 ├── status
 ├── priority
 ├── assignee
 ├── dates
 ├── progress
 ├── labels
 └── project
```

The visual card then renders that information.

That distinction is extremely important.

---

# 2. The final roadmap editor

The interface should become something like:

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ Klyro │ Roadmaps › Product Delivery Roadmap        ● Saved   Share Export   │
├───────┬───────────────────────────────────────────────────────────┬─────────┤
│       │                                                           │         │
│ TOOLS │                     CANVAS                                │ PROPER- │
│       │                                                           │ TIES    │
│ Select│                                                           │         │
│ Pan   │       Product Delivery Roadmap                            │ Object  │
│ Text  │       From idea to launch — building together            │         │
│ Shape │                                                           │ Style   │
│ Line  │      ◆────────◆────────◆────────◆                         │         │
│ Task  │                                                           │ Position│
│ Date  │   ┌─────────┐ ┌─────────┐ ┌─────────┐                    │         │
│ Note  │   │ Task    │ │ Task    │ │ Task    │                    │         │
│ Frame │   └─────────┘ └─────────┘ └─────────┘                    │         │
│ Image │                                                           │         │
│       │        ┌──────────────┐       ┌─────────────┐             │         │
│       │        │ Dependencies │       │ Metrics     │             │         │
│       │        └──────────────┘       └─────────────┘             │         │
│       │                                                           │         │
├───────┴───────────────────────────────────────────────────────────┴─────────┤
│  −   100%   +       Grid   Snap       Undo   Redo             24 objects   │
└─────────────────────────────────────────────────────────────────────────────┘
```

The **canvas is the product**.

The sidebars are tools for manipulating the canvas.

---

# 3. The left Tools system

The left toolbar should not simply contain shapes.

It should contain **creation primitives**.

## General

```text
Select
Pan
Zoom
```

## Drawing

```text
Pen
Line
Arrow
Connector
```

## Shapes

```text
Rectangle
Rounded Rectangle
Circle
Ellipse
Triangle
Diamond
Pentagon
Hexagon
Octagon
Star
Custom Shape
```

## Flowchart

```text
Process
Decision
Input
Output
Document
Database
Start
End
```

## Klyro Objects

This is one of the most important sections.

```text
Task
Project
Milestone
Goal
Release
Person
Team
Date
Metric
Progress
```

These don't create generic drawings.

They create **Klyro-connected objects**.

---

# 4. Creating a task card

Suppose the user clicks:

```text
Task
```

and then drags on the canvas.

Instead of creating a plain rectangle, Klyro should open:

```text
Create Task

○ Existing task
○ Create new task

Project
[ Product Development ▼ ]

Task
[ Search tasks... ]

Display
[ Detailed Card ▼ ]

Theme
[ Blue ▼ ]

[ Create ]
```

If they choose an existing task:

```text
KLY-105
Frontend Development
```

Klyro creates a live task object.

If they choose:

> Create new task

then:

```text
Create Task

Title
Frontend Development

Project
Product Development

Assignee
James

Status
In Progress

Priority
High

Start
Jun 1

Due
Jul 15

[ Create Task ]
```

Once created:

```text
Task database
       ↓
Canvas Task Object
       ↓
Rendered Card
```

---

# 5. The card itself should be configurable

This is where your reference image becomes a **design system**, rather than a hardcoded design.

A user should be able to choose:

### Card layout

```text
Compact
Standard
Detailed
Minimal
Timeline
Progress
```

### Example: Detailed

```text
┌─────────────────────────────┐
│ 📄 Frontend Development     │
│ KLY-105                     │
│                             │
│ ● In Progress               │
│                             │
│ 👤 James                    │
│ Jun 1 — Jul 15              │
└─────────────────────────────┘
```

### Compact

```text
┌─────────────────────────────┐
│ 📄 Frontend Development     │
│ ● In Progress    👤 James   │
└─────────────────────────────┘
```

### Progress card

```text
┌─────────────────────────────┐
│ Frontend Development        │
│                             │
│ ███████████████░░░  78%     │
│                             │
│ James · Jul 15              │
└─────────────────────────────┘
```

---

# 6. Card colors

The user should be able to customize colors.

For example:

```text
Card Appearance

Background
○ White
○ Blue
○ Purple
○ Green
○ Yellow
○ Orange
○ Pink
○ Custom

Border
○ Same as background
○ Darker
○ Custom

Accent
○ Blue
○ Purple
○ Green
○ Orange
○ Custom
```

Or use a color picker:

```text
Background
[ #EFF6FF ]

Border
[ #BFDBFE ]

Accent
[ #2563EB ]
```

This means users can produce:

```text
Blue cards
Green cards
Purple cards
Orange cards
Pink cards
Neutral cards
```

without Klyro having to create a new component for every variation.

---

# 7. Status colors

Status should also have semantic colors.

For example:

```text
Done
→ green

In Progress
→ blue

Planned
→ purple

Blocked
→ red

Review
→ orange

Not Started
→ gray
```

But importantly:

**the user can customize the semantic color.**

So the database should store:

```ts
status: {
  id: "in_progress",
  name: "In Progress",
  color: "#2563EB"
}
```

rather than hardcoding:

```ts
if (status === "in_progress") blue
```

---

# 8. Project phases

The large colored sections in the reference image should also be actual configurable objects.

For example:

```text
Discovery
Design
Development
Testing
Launch
```

These are not just rectangles.

They should be:

```ts
RoadmapPhase
```

with:

```ts
interface RoadmapPhase {
  id: string;
  roadmapId: string;

  name: string;

  startDate?: Date;
  endDate?: Date;

  color: string;

  order: number;

  objectId: string;
}
```

The visual representation could be:

```text
┌────────────────┐
│ 1. Discovery   │
│ Apr 1–Apr 30   │
└────────────────┘
```

The user can change:

```text
Title
Date
Color
Icon
Width
Height
Shape
```

---

# 9. Roadmap title/header

The title at the top should also be editable.

Example:

```text
🚀 Product Delivery Roadmap
From idea to launch — building the future, together.
```

The user could click the title and change:

```text
Product Delivery Roadmap
```

to:

```text
Klyro Mobile App
```

And the description:

```text
From idea to launch — building the future, together.
```

to:

```text
Our Q4 mobile application delivery plan.
```

This should be a **Roadmap Header object**.

---

# 10. Header object

```ts
interface RoadmapHeader {
  id: string;
  roadmapId: string;

  title: string;
  description?: string;

  icon?: string;
  iconColor?: string;

  position: {
    x: number;
    y: number;
  };

  style: {
    titleSize: number;
    titleWeight: number;
    titleColor: string;

    descriptionSize: number;
    descriptionColor: string;
  };
}
```

It can therefore be moved around if the user wants.

---

# 11. Milestones

The reference image has:

```text
🚩 Project Kickoff
Apr 1, 2025

◆ Alpha Release
Jun 15, 2025

◆ Beta Release
Aug 30, 2025

⭐ Public Launch
Nov 15, 2025
```

These should be actual:

```text
Milestone objects
```

A milestone has:

```ts
interface Milestone {
  id: string;
  projectId: string;

  name: string;

  description?: string;

  date: Date;

  status: string;

  progress: number;

  icon: string;

  color: string;
}
```

The canvas object then references:

```ts
milestoneId
```

---

# 12. Dates

Users should also be able to place standalone dates.

For example:

```text
        OCTOBER 30
        MVP Launch
```

The Date tool creates:

```ts
DateCanvasObject
```

with:

```ts
date: "2026-10-30"
label: "MVP Launch"
```

The date can be visually styled independently.

---

# 13. Progress

This is another important difference between a drawing tool and Klyro.

If the user creates:

```text
Progress
```

they should be able to choose:

```text
Progress source

○ Manual
○ Task completion
○ Project completion
○ Milestone completion
○ Custom metric
```

For example:

```text
Project completion
```

Klyro calculates:

```text
Completed tasks
─────────────── × 100
Total tasks
```

If:

```text
18 completed
24 total
```

then:

```text
75%
```

The canvas automatically renders:

```text
██████████████░░░░ 75%
```

If another task becomes completed:

```text
18 / 24
```

becomes:

```text
19 / 24
```

and the roadmap updates.

---

# 14. Metrics

The reference image includes:

```text
Key Metrics

5
Phases

10
Tasks

4
Milestones

12
Team Members
```

This should be a real:

```text
Metric Card
```

Users can select:

```text
Metric

Tasks
Completed Tasks
Open Tasks
Milestones
Team Members
Project Progress
Deployments
PRs
Releases
Custom
```

Then:

```text
┌──────────────────────────┐
│ Key Metrics              │
│                          │
│ 24       6       4       │
│ Tasks    Milestones ...  │
└──────────────────────────┘
```

The numbers are live.

---

# 15. Team object

Users can place:

```text
Team
```

onto the canvas.

For example:

```text
┌─────────────────────────────┐
│ 👥 Team                     │
│                             │
│ 👤 👤 👤 👤 +5             │
│                             │
│ 12 members                  │
└─────────────────────────────┘
```

The avatars should **never be manually typed into the roadmap**.

They come from Klyro's user system.

---

# 16. Where team member profiles come from

This is the part you specifically asked about.

Klyro already has:

```text
Workspace
```

which contains:

```text
Workspace Members
```

A project has:

```text
Project Members
```

Therefore:

```text
Workspace
   │
   ├── Fareed
   ├── Sarah
   ├── James
   ├── Emily
   └── Alex
         │
         ↓
      Project
         │
         ├── Fareed
         ├── Sarah
         └── James
               │
               ↓
            Roadmap
```

The roadmap doesn't maintain another independent list of users.

---

# 17. User profile data

Every Klyro user should have something like:

```ts
interface User {
  id: string;

  name: string;
  username: string;

  email: string;

  avatarUrl?: string;

  avatarType?: string;

  jobTitle?: string;

  timezone?: string;

  createdAt: Date;
}
```

Project membership:

```ts
interface ProjectMember {
  id: string;

  projectId: string;
  userId: string;

  role: ProjectRole;

  joinedAt: Date;
}
```

So when the roadmap needs an assignee:

```text
Select Assignee
```

Klyro queries:

```text
Project Members
```

and displays:

```text
┌──────────────────────────┐
│ 🔎 Search members...     │
├──────────────────────────┤
│ 👤 Sarah                 │
│    Product Designer      │
│                          │
│ 👤 James                 │
│    Frontend Developer    │
│                          │
│ 👤 Emily                 │
│    Product Manager       │
└──────────────────────────┘
```

---

# 18. Avatar system

The avatar shown on roadmap cards should use:

```text
user.avatarUrl
```

If the user hasn't uploaded an avatar:

```text
user.avatarUrl = null
```

Klyro uses its generated Klyro avatar.

Therefore:

```text
User profile
      ↓
Avatar
      ↓
Project member
      ↓
Task assignee
      ↓
Roadmap task card
```

If Sarah changes her avatar in her profile, every roadmap card using Sarah automatically updates.

---

# 19. User names on cards

Same principle.

The roadmap stores:

```ts
assigneeId: "user_123"
```

not:

```ts
assigneeName: "Sarah"
```

The renderer gets:

```text
user_123
 ↓
Sarah
 ↓
Avatar
 ↓
Role
```

This prevents stale information.

---

# 20. Connectors

The lines in the reference image are actual relationships.

For example:

```text
Research
     │
     └────────→ UI/UX Design
                     │
                     └────────→ Frontend
```

A connector should store:

```ts
interface RoadmapConnection {
  id: string;

  roadmapId: string;

  sourceObjectId: string;
  targetObjectId: string;

  type:
    | "depends_on"
    | "blocks"
    | "leads_to"
    | "requires"
    | "related_to"
    | "precedes"
    | "follows";

  style: {
    color: string;
    width: number;
    dash: string;
  };

  startArrow: string;
  endArrow: string;

  routing: "straight" | "curved" | "orthogonal" | "bezier";

  label?: string;
}
```

---

# 21. Connector styling

When a connector is selected, the right sidebar becomes:

```text
Connector

Relationship
[ Depends On ▼ ]

Line
────────────────

Color
[ #2563EB ]

Width
[ 2px ]

Style
○ Solid
○ Dashed
○ Dotted

Routing
○ Straight
○ Curved
○ Orthogonal
○ Bezier

Start
[ None ▼ ]

End
[ Arrow ▼ ]

Label
[ Requires ]
```

So users can create visually different relationships.

---

# 22. Connector intelligence

The important part:

If this:

```text
A ───────→ B
```

exists and B moves:

```text
A ─────────────→ B
```

the connector follows B.

It shouldn't remain behind like a normal drawing.

The connector references:

```text
sourceObjectId
targetObjectId
```

rather than just storing:

```text
x1
y1
x2
y2
```

---

# 23. Automatic connector routing

For orthogonal connectors:

```text
A ──────┐
        │
        └──────── B
```

Klyro calculates the path.

If another card appears:

```text
A ──────┐
        │
      [X]
        │
        └──────── B
```

the routing engine can find another route.

This is what makes the canvas feel like a real professional diagramming tool.

---

# 24. Right Properties sidebar

The right sidebar is **contextual**.

It changes according to the selected object.

If nothing is selected:

```text
ROADMAP

Name
Product Delivery Roadmap

Description
...

Owner
Fareed

Canvas

Background
○ White
○ Off-white
○ Gray

Grid
● Dots

Snap
ON
```

---

# 25. When a task is selected

The sidebar becomes:

```text
TASK

KLY-105
Frontend Development

Task
[ Open Task ↗ ]

Project
Product Development

Assignee
👤 James

Status
[ In Progress ]

Priority
[ High ]

Start
Jun 1

Due
Jul 15

Progress
78%

────────────────

DISPLAY

Layout
[ Detailed ]

Theme
[ Green ]

Show
☑ Task key
☑ Status
☑ Assignee
☑ Dates
☑ Progress
```

Then:

```text
STYLE

Background
[ #FFFFFF ]

Border
[ #BFDBFE ]

Radius
[ 12 ]

Shadow
[ Soft ]

Accent
[ #2563EB ]
```

---

# 26. When a phase is selected

```text
PHASE

Development

Start
Jun 1

End
Aug 15

Color
[ #D1FAE5 ]

Icon
[ ⚙ ]

────────────────

LAYOUT

Width
420

Height
80

Radius
12

Text
Center

────────────────

LINKED DATA

Project
Product Development

Tasks
8
```

---

# 27. When a person is selected

```text
PERSON

👤 James

Frontend Developer

Project
Product Development

Tasks
8

Status
Available

────────────────

DISPLAY

Show Avatar     ✓
Show Name       ✓
Show Role       ✓
Show Task Count ✓

Avatar Size
32px
```

---

# 28. When a metric is selected

```text
METRIC

Key Metrics

Metric
[ Project Tasks ▼ ]

Source
[ Product Development ]

Value
24

Display
○ Number
○ Progress
○ Percentage

Style
[ Card ]

Color
[ Blue ]
```

---

# 29. Layers tab

The right sidebar should also contain:

```text
Properties | Layers
```

Layers:

```text
ROADMAP

▼ Header
   Product Delivery Roadmap

▼ Milestones
   Public Launch
   Beta Release
   Alpha Release
   Project Kickoff

▼ Phases
   Discovery
   Design
   Development
   Testing
   Launch

▼ Tasks
   Research & Planning
   Market Analysis
   UI/UX Design
   Design System
   Frontend Development
   Backend Development
   QA & Testing
   Bug Fixes
   Production Deploy

▼ Metrics
   Core Features
   Dependencies
   Key Metrics

▼ Team
   Engineering Team
```

Users can:

```text
drag → reorder
eye → hide
lock → lock
```

---

# 30. Grouping

Users should be able to select:

```text
Discovery phase
+ Research
+ Market Analysis
```

then:

```text
Right click
→ Group
```

Now:

```text
Discovery Group
 ├── Phase
 ├── Research
 └── Market Analysis
```

Moving the group moves everything inside it.

---

# 31. Frames

The user can create:

```text
Frame
```

and name it:

```text
Q4 Product Launch
```

Inside:

```text
┌─────────────────────────────────────────┐
│ Q4 Product Launch                       │
│                                         │
│   Discovery → Design → Development      │
│                                         │
│   Tasks                                 │
│   Milestones                            │
│   Team                                  │
└─────────────────────────────────────────┘
```

Frames are useful for:

```text
Q1
Q2
Q3
Q4
Sprint 1
Sprint 2
MVP
Phase 1
Phase 2
```

---

# 32. Templates

This is how Klyro can make it easy to achieve the exact type of roadmap shown in the image **without hardcoding it**.

When creating:

```text
New Roadmap
```

show:

```text
Start from

Blank Canvas

Templates

┌──────────────────────┐
│ Product Roadmap      │
│ ███████████████      │
└──────────────────────┘

┌──────────────────────┐
│ Product Launch       │
│ ███████████████      │
└──────────────────────┘

┌──────────────────────┐
│ Software Project     │
│ ███████████████      │
└──────────────────────┘

┌──────────────────────┐
│ Sprint Planning      │
│ ███████████████      │
└──────────────────────┘

┌──────────────────────┐
│ Startup Roadmap      │
│ ███████████████      │
└──────────────────────┘
```

The **Product Delivery Roadmap** template could initially generate a structure similar to your reference:

```text
Header
↓
Milestone line
↓
Phase sections
↓
Task cards
↓
Dependency connectors
↓
Team card
↓
Feature card
↓
Dependency card
↓
Metrics card
```

But every generated object remains independently editable.

---

# 33. Templates are not screenshots

This is critical.

Don't implement:

```text
if template === "product"
  render fixed image
```

Instead:

```text
Template
   ↓
Template JSON
   ↓
Create Canvas Objects
   ↓
Store in database
   ↓
Render normally
```

Example:

```ts
{
  type: "phase",
  name: "Discovery",
  x: 120,
  y: 220,
  width: 400,
  height: 80,
  style: {
    background: "#DBEAFE",
    border: "#93C5FD"
  }
}
```

The user can then change everything.

---

# 34. Roadmap object database

I would structure the database around:

```text
roadmaps
roadmap_objects
roadmap_connections
roadmap_comments
roadmap_versions
roadmap_access
roadmap_templates
```

### Roadmaps

```text
id
project_id
name
description
owner_id
created_by
created_at
updated_at
version
```

---

# 35. Roadmap objects

```text
id
roadmap_id

type

x
y
width
height
rotation

z_index

locked
hidden

data
style

created_by
created_at
updated_at
```

`data` contains type-specific information.

For example:

```json
{
  "type": "task",
  "data": {
    "taskId": "task_123",
    "displayMode": "detailed"
  }
}
```

---

# 36. Styles

Keep styling separate from the actual data.

```ts
interface CanvasStyle {
  background?: string;

  borderColor?: string;
  borderWidth?: number;
  borderStyle?: "solid" | "dashed" | "dotted";

  radius?: number;

  opacity?: number;

  shadow?: "none" | "soft" | "medium";

  textColor?: string;
  fontSize?: number;
  fontWeight?: number;

  accentColor?: string;
}
```

This gives you the freedom to let users customize the roadmap heavily.

---

# 37. Live objects vs visual objects

There should be two major categories.

### Visual objects

```text
Rectangle
Circle
Text
Line
Image
Note
```

These are owned entirely by the roadmap.

### Klyro objects

```text
Task
Project
Milestone
Goal
Release
Person
Team
Metric
```

These are linked to Klyro data.

Therefore:

```text
Canvas
│
├── Rectangle
├── Text
├── Note
│
├── Task → taskId
├── Person → userId
├── Project → projectId
├── Milestone → milestoneId
└── Metric → query
```

This is the architecture that makes Klyro's roadmap special.

---

# 38. Automatic updates

Suppose:

```text
Frontend Development
```

is:

```text
In Progress
78%
James
Jun 1 — Jul 15
```

James completes another subtask.

The task becomes:

```text
85%
```

Klyro emits:

```text
TASK_UPDATED
```

The roadmap listens for the change.

Then:

```text
Database
 ↓
Event
 ↓
Roadmap object
 ↓
Renderer
 ↓
Card updates
```

The user doesn't need to manually edit the card.

---

# 39. Project data integration

The roadmap belongs to a project:

```text
Project
 ├── Tasks
 ├── Members
 ├── Milestones
 ├── Releases
 ├── Repositories
 └── Roadmaps
```

Therefore when creating a task object:

```text
Task
```

the default source is:

```text
Current Project
```

This means the task picker can immediately show:

```text
Project Tasks

KLY-101 Research
KLY-102 Market Analysis
KLY-103 UI/UX Design
KLY-104 Design System
KLY-105 Frontend Development
...
```

---

# 40. Team member appearance

A person can appear on the roadmap in multiple ways.

### Task assignee

```text
👤 James
```

### Person object

```text
┌───────────────┐
│    👤         │
│    James      │
│ Frontend Dev  │
└───────────────┘
```

### Team object

```text
👤 👤 👤 👤 +5
12 members
```

### Metric

```text
12
Team Members
```

All three use the same underlying membership system.

---

# 41. Permissions

Roadmap permissions should inherit from the project by default.

```text
Project Owner
Project Admin
Contributor
Viewer
```

But the roadmap can optionally override access.

For example:

```text
Viewer
Commenter
Editor
Owner
```

Editor can:

```text
create objects
move objects
edit styles
connect objects
delete objects
```

Viewer can:

```text
zoom
pan
inspect
```

Commenter can:

```text
comment
annotate
```

Owner can:

```text
share
change permissions
delete roadmap
restore versions
```

---

# 42. Autosave

This needs to be designed carefully.

Do **not** save the entire roadmap to the database every time the mouse moves.

For example, if the user drags:

```text
Task
```

from:

```text
x: 200
```

to:

```text
x: 700
```

there may be hundreds of mouse events.

You don't want:

```text
UPDATE database
UPDATE database
UPDATE database
UPDATE database
...
```

---

# 43. Autosave architecture

Instead:

```text
Mouse movement
      ↓
Local canvas state
      ↓
Render immediately
      ↓
Mouse released
      ↓
Create change
      ↓
Debounce
      ↓
Save API
      ↓
Database
```

For normal editing:

```text
User changes property
        ↓
Local state updates
        ↓
300–800ms debounce
        ↓
Save
```

For dragging:

```text
drag start
   ↓
local movement
   ↓
drag end
   ↓
persist final position
```

---

# 44. Save status

The top bar should show:

```text
Saving...
```

then:

```text
● Saved
```

If saving fails:

```text
● Error saving
```

But it should also have:

```text
Retry
```

and ideally:

```text
Changes stored locally
```

so users don't lose work.

---

# 45. Autosave state machine

Use:

```text
IDLE
 ↓
DIRTY
 ↓
SAVING
 ↓
SAVED
```

Failure:

```text
SAVING
 ↓
ERROR
 ↓
RETRYING
 ↓
SAVED
```

UI:

```text
✓ Saved
```

or:

```text
Saving...
```

or:

```text
⚠ Unable to save
```

---

# 46. Local persistence

For reliability, keep a local copy using:

```text
IndexedDB
```

or another client-side persistence layer.

So:

```text
Canvas changes
       ↓
React state
       ↓
IndexedDB
       ↓
API
       ↓
PostgreSQL
```

If the internet disappears:

```text
OFFLINE
```

the user can continue working.

When connectivity returns:

```text
Local changes
      ↓
Sync queue
      ↓
Server
```

---

# 47. Conflict handling

If two people are editing:

```text
Fareed moves Task A
Sarah changes Task A color
```

Klyro should not blindly overwrite everything.

Each object should have:

```text
version
updatedAt
updatedBy
```

For more advanced collaboration, use:

```text
CRDT / operational synchronization
```

especially for:

```text
text editing
comments
simultaneous canvas manipulation
```

For an initial implementation, object-level versioning + WebSockets can be sufficient.

---

# 48. Realtime collaboration

Eventually:

```text
Fareed
   ↓
WebSocket
   ↓
Klyro Realtime Server
   ↓
Sarah
James
Emily
```

Events:

```text
OBJECT_CREATED
OBJECT_UPDATED
OBJECT_MOVED
OBJECT_RESIZED
OBJECT_DELETED

CONNECTION_CREATED
CONNECTION_UPDATED

COMMENT_CREATED

SELECTION_CHANGED
CURSOR_MOVED
```

So if Sarah moves:

```text
Frontend Development
```

Fareed sees it move in real time.

---

# 49. Undo/Redo

Every meaningful canvas operation creates a history entry.

For example:

```text
CREATE_OBJECT
MOVE_OBJECT
RESIZE_OBJECT
DELETE_OBJECT
STYLE_OBJECT
CREATE_CONNECTION
DELETE_CONNECTION
GROUP_OBJECTS
```

History:

```text
Current
 ↓
Move Task
 ↓
Change Color
 ↓
Create Connector
 ↓
Resize Card
```

Undo:

```text
Ctrl + Z
```

Redo:

```text
Ctrl + Shift + Z
```

---

# 50. Version history

Autosave should not mean every tiny mouse movement becomes a visible version.

Instead:

```text
Autosave
```

happens continuously.

But:

```text
Version Snapshot
```

can happen at meaningful points.

For example:

```text
Today 11:42 PM
"Added launch phase"

Today 10:15 PM
"Created task structure"

Yesterday 6:30 PM
"Initial roadmap"
```

Users can:

```text
View
Compare
Restore
Duplicate
```

---

# 51. The roadmap should remember everything

When the user closes:

```text
Product Delivery Roadmap
```

and returns tomorrow:

```text
same canvas
same positions
same styles
same connections
same zoom
same selected view
```

The database stores:

```text
objects
positions
dimensions
styles
connections
viewport
layers
settings
```

---

# 52. Viewport persistence

Store:

```ts
interface RoadmapViewport {
  x: number;
  y: number;
  zoom: number;
}
```

So if the user was zoomed into:

```text
Development
```

they return to the same area.

---

# 53. Canvas engine

For this feature, I strongly recommend **not building the entire canvas using normal HTML div drag-and-drop**.

Use a proper canvas/diagram engine architecture.

Conceptually:

```text
RoadmapEditor
      │
      ├── CanvasRenderer
      ├── SelectionManager
      ├── ObjectManager
      ├── ConnectionManager
      ├── HistoryManager
      ├── ViewportManager
      ├── InteractionManager
      ├── CollaborationManager
      └── ExportRenderer
```

The application layer sits above it:

```text
Klyro Roadmap
       ↓
Canvas Engine
       ↓
Klyro Object System
       ↓
Project / Task / User / Milestone data
```

---

# 54. Export

When users select:

```text
Export
```

they should get:

```text
Export Roadmap

Format

○ PNG
○ JPG
○ JPEG
○ HEIC
○ PDF
○ SVG

Area

○ Entire roadmap
○ Current viewport
○ Selected objects
○ Frame

Quality

○ Standard
○ High
○ Print

☑ Background
☑ Task information
☑ Dates
☑ Klyro branding

[ Export ]
```

The export should be generated from the **scene graph**, not by taking a browser screenshot.

```text
Canvas State
     ↓
Export Renderer
     ↓
SVG / PDF / Raster
```

---

# 55. The complete object relationship

The most important architecture is this:

```text
                         KLYRO PROJECT
                              │
        ┌─────────────────────┼─────────────────────┐
        ↓                     ↓                     ↓
      Tasks               Members              Milestones
        │                     │                     │
        │                     │                     │
        └─────────────┬───────┴─────────────┬───────┘
                      ↓                     ↓
                ROADMAP DATA          LIVE QUERIES
                      │
                      ↓
              ROADMAP OBJECTS
                      │
        ┌─────────────┼──────────────┐
        ↓             ↓              ↓
     Task Card     Person Card    Milestone
        │             │              │
        └─────────────┼──────────────┘
                      ↓
                  CANVAS
                      │
        ┌─────────────┼─────────────┐
        ↓             ↓             ↓
    Connectors       Text         Shapes
        │
        ↓
     Relationships
```

This is what makes it **Klyro**, rather than simply another Miro-style drawing application.

---

# 56. Example: building the reference roadmap from scratch

A user opens:

```text
New Roadmap
→ Blank Canvas
```

### Step 1

Select:

```text
Text
```

Create:

```text
Product Delivery Roadmap
```

### Step 2

Create another text:

```text
From idea to launch — building the future, together.
```

### Step 3

Select:

```text
Milestone
```

Create:

```text
Project Kickoff
Apr 1
```

### Step 4

Create:

```text
Milestone
```

```text
Alpha Release
Jun 15
```

### Step 5

Create:

```text
Milestone
```

```text
Beta Release
Aug 30
```

### Step 6

Create:

```text
Milestone
```

```text
Public Launch
Nov 15
```

### Step 7

Select:

```text
Connector
```

Connect:

```text
Kickoff
   ↓
Alpha
   ↓
Beta
   ↓
Launch
```

### Step 8

Select:

```text
Phase
```

Create:

```text
Discovery
```

Set:

```text
Color: Blue
Date: Apr 1–Apr 30
```

### Step 9

Repeat:

```text
Design
Development
Testing
Launch
```

### Step 10

Select:

```text
Task
```

Add:

```text
Research & Planning
```

Link it to:

```text
KLY-101
```

Klyro automatically renders:

```text
title
task key
status
assignee
avatar
dates
```

### Step 11

Create:

```text
Task
```

for:

```text
Frontend Development
```

### Step 12

Use:

```text
Connector
```

to create:

```text
Research
      ↓
Design
      ↓
Frontend
```

### Step 13

Select:

```text
Team
```

Choose:

```text
Product Development Team
```

Klyro pulls:

```text
12 members
```

and renders their avatars.

### Step 14

Select:

```text
Metric
```

Choose:

```text
Project Tasks
```

Klyro calculates the number automatically.

And you've effectively recreated the **structure and visual language** of the reference image without the image itself being hardcoded.

---

# 57. The most important UX improvement

I would add a **Klyro Objects** section prominently in the left toolbar.

Instead of users having to manually draw everything:

```text
Klyro Objects

+ Task
+ Project
+ Milestone
+ Goal
+ Release
+ Person
+ Team
+ Date
+ Metric
+ Progress
```

Then:

```text
Drawing

Rectangle
Circle
Diamond
...
```

This creates a clear distinction:

> **Draw anything you want, or insert real Klyro project data directly onto the canvas.**

That is the feature I would make central to Klyro's roadmap.

---

# 58. Final architecture

Your roadmap system should ultimately look like:

```text
                        KLYRO ROADMAP
                              │
             ┌────────────────┴────────────────┐
             │                                 │
        VISUAL ENGINE                    KLYRO DATA
             │                                 │
      ┌──────┼──────┐                 ┌───────┼────────┐
      ↓      ↓      ↓                 ↓       ↓        ↓
   Shapes  Text  Connectors          Tasks   Users   Milestones
      │      │      │                 │       │        │
      └──────┼──────┘                 │       │        │
             ↓                        │       │        │
        Scene Graph ◄─────────────────┴───────┴────────┘
             │
             ↓
       Canvas Renderer
             │
       ┌─────┼─────┐
       ↓     ↓     ↓
    Browser Realtime Export
       │     │     │
       ↓     ↓     ↓
    Local  WebSocket PDF/PNG/SVG
    Save
       │
       ↓
   PostgreSQL
```

And the user experience becomes:

> **Choose a tool → place an object → configure it → optionally connect it to real Klyro data → style it → connect it → move it → Klyro saves it → collaborators see it → underlying project data keeps it alive.**

That is the system I would build rather than treating the reference screenshot as a fixed design.