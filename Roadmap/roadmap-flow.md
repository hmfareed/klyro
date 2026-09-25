Yes — I get exactly what you mean.

You **don't want a traditional "roadmap page" with a few cards on a timeline**. You want Klyro to have a **full visual workspace/canvas**, where the roadmap itself is the worksheet and the user has a complete toolbox for building diagrams, flows, plans, architecture maps, timelines, mind maps, product plans, etc.

The right mental model is:

> **Klyro Roadmap = an infinite visual workspace + Klyro's structured project objects.**

So a user can freely draw and arrange things like a diagramming/design application, while still being able to connect those objects to **real Klyro tasks, projects, milestones, dates, people, and development work**.

# Klyro Roadmap Workspace — Complete Specification

---

# 1. The Workspace

When the user creates a roadmap, they should enter a dedicated full-screen workspace.

```text
┌──────────────────────────────────────────────────────────────────────┐
│ KLYRO     Roadmap: Klyro Product Launch       Saved ✓    Share      │
├───────────┬──────────────────────────────────────────────────────────┤
│           │                                                          │
│           │                                                          │
│  TOOLS    │                                                          │
│           │                                                          │
│  Select   │                  CANVAS                                  │
│  Hand     │                                                          │
│  Text     │                                                          │
│  Shape    │                                                          │
│  Line     │                                                          │
│  Connector│                                                          │
│  Task     │                                                          │
│  Date     │                                                          │
│  Image    │                                                          │
│  Note     │                                                          │
│  Frame    │                                                          │
│           │                                                          │
│           │                                                          │
├───────────┴──────────────────────────────────────────────────────────┤
│  −   100%   +     Grid     Snap     Undo     Redo        Export      │
└──────────────────────────────────────────────────────────────────────┘
```

The **canvas should dominate the screen**.

Not a giant dashboard.

Not a normal form.

Not a table.

The canvas is the product.

---

# 2. Infinite Canvas

The central workspace should be effectively infinite.

Users can:

- pan
- zoom
- zoom to selection
- zoom to fit
- move around
- create objects anywhere
- drag objects
- select multiple objects
- resize objects
- rotate objects
- duplicate objects
- copy/paste objects
- group objects
- lock objects
- hide objects

There shouldn't be a fixed "page" boundary while working.

Conceptually:

```text
                    INFINITE CANVAS

      ←────────────────────────────────────────→

              ┌─────────────┐
              │   IDEA      │
              └──────┬──────┘
                     │
                     ▼
             ┌───────────────┐
             │    DESIGN     │
             └───────┬───────┘
                     │
            ┌────────┴────────┐
            ▼                 ▼
      ┌───────────┐     ┌────────────┐
      │ FRONTEND  │     │  BACKEND   │
      └─────┬─────┘     └─────┬──────┘
            │                  │
            └────────┬─────────┘
                     ▼
               ┌──────────┐
               │  LAUNCH  │
               └──────────┘
```

---

# 3. The Tools Button

This is one of the things you specifically requested.

Instead of cluttering the interface with every possible tool, have a primary:

> **Tools**

button.

Clicking it opens a tool panel/popover.

```text
┌─────────────────────────────┐
│ Tools                       │
├─────────────────────────────┤
│                             │
│ GENERAL                     │
│ ◇ Select                    │
│ ✋ Pan                       │
│ T Text                      │
│                             │
│ SHAPES                      │
│ □ Rectangle                 │
│ ○ Circle                    │
│ ◇ Diamond                   │
│ △ Triangle                  │
│ ⬡ Hexagon                   │
│ ☆ Star                      │
│                             │
│ CONNECTORS                  │
│ ─ Straight                  │
│ ↝ Curved                    │
│ ⌁ Elbow                     │
│ ↯ Zigzag                    │
│ → Arrow                    │
│                             │
│ KLYRO OBJECTS               │
│ ✓ Task                      │
│ ◆ Milestone                 │
│ ◉ Goal                      │
│ ◫ Project                   │
│ ◷ Date                      │
│ 👤 Person                   │
│                             │
│ CONTENT                     │
│ 🖼 Image                    │
│ 📝 Note                     │
│ ▣ Frame                     │
│ 🔗 Link                     │
└─────────────────────────────┘
```

Use **Lucide icons**, not emojis in the actual UI.

---

# 4. Tool Categories

The tool system should be divided into:

```text
Tools
│
├── General
│   ├── Select
│   ├── Pan
│   └── Zoom
│
├── Drawing
│   ├── Pen
│   ├── Line
│   ├── Arrow
│   └── Connector
│
├── Shapes
│   ├── Rectangle
│   ├── Rounded Rectangle
│   ├── Circle
│   ├── Ellipse
│   ├── Triangle
│   ├── Diamond
│   ├── Pentagon
│   ├── Hexagon
│   ├── Octagon
│   ├── Star
│   └── Custom Shape
│
├── Flowchart
│   ├── Process
│   ├── Decision
│   ├── Input
│   ├── Output
│   ├── Database
│   ├── Document
│   ├── Start
│   └── End
│
├── Klyro Objects
│   ├── Task
│   ├── Project
│   ├── Milestone
│   ├── Goal
│   ├── Release
│   ├── Person
│   ├── Team
│   └── Date
│
├── Content
│   ├── Text
│   ├── Note
│   ├── Image
│   ├── Link
│   └── File
│
└── Layout
    ├── Frame
    ├── Section
    └── Group
```

---

# 5. Selecting Objects

Default tool:

**Select**

User clicks an object:

```text
┌───────────────────────┐
│                       │
│    Authentication     │
│                       │
└───────────────────────┘
```

Selection handles appear:

```text
•───────────────────────•
│                       │
│    Authentication     │
│                       │
•───────────────────────•
```

Handles allow:

- resize
- rotate
- move

---

# 6. Dragging

Dragging should feel natural.

```text
Mouse down
    ↓
Move
    ↓
Object follows cursor
    ↓
Mouse up
    ↓
Canvas saves position
```

Objects should optionally snap to:

- grid
- nearby objects
- alignment guides
- connection points

---

# 7. Snap System

Users can toggle:

```text
Grid Snap       ON
Object Snap     ON
Smart Guides    ON
```

Example:

```text
┌────────────┐
│   CARD A   │
└────────────┘
       │
       │
┌────────────┐
│   CARD B   │
└────────────┘
```

When B approaches A:

```text
          │
          │  alignment guide
          ▼
──────────┼──────────
          │
```

---

# 8. Shapes

Shapes should be actual editable vector objects.

### Basic

- Rectangle
- Rounded rectangle
- Circle
- Ellipse
- Triangle
- Diamond
- Pentagon
- Hexagon
- Octagon
- Star

### Flowchart

- Process
- Decision
- Data
- Document
- Database
- Terminator
- Predefined process

### Technical

- Server
- Database
- API
- User
- Browser
- Cloud
- Mobile
- Service

---

# 9. Shape Creation

User chooses:

**Rectangle**

Then clicks and drags:

```text
Mouse down
      ↓
Drag
      ↓
Mouse up
```

Result:

```text
┌────────────────────────────┐
│                            │
│                            │
└────────────────────────────┘
```

Immediately allow typing.

User types:

> Authentication

Result:

```text
┌────────────────────────────┐
│      Authentication        │
└────────────────────────────┘
```

---

# 10. Text Inside Shapes

Double-click the shape.

Cursor appears.

```text
┌────────────────────────────┐
│ Authentication|            │
└────────────────────────────┘
```

Support:

- title
- subtitle
- body
- lists
- bold
- italic
- links

Example:

```text
┌──────────────────────────────┐
│ Authentication               │
│                              │
│ Google OAuth                 │
│ Email login                  │
│ 2FA                          │
└──────────────────────────────┘
```

---

# 11. Text Anywhere

The Text tool allows:

```text
Click canvas
      ↓
Type
```

Example:

```text
Q4 PRODUCT ROADMAP
```

Text is its own object.

It can be:

- moved
- resized
- edited
- styled
- rotated
- duplicated

---

# 12. Text Formatting Toolbar

When text is selected:

```text
┌──────────────────────────────────────────┐
│ Font   Size   B   I   U   Align   Color │
└──────────────────────────────────────────┘
```

Properties:

- font
- size
- weight
- color
- alignment
- line height
- letter spacing
- text width
- background
- border
- opacity

---

# 13. Connectors

This is one of the most important systems.

Every shape should have **connection points**.

Example:

```text
             ●
             │
      ● ┌─────────┐ ●
        │  TASK   │
      ● └─────────┘ ●
             │
             ●
```

When hovering near a connection point, show it.

---

# 14. Connecting Two Shapes

User selects connector.

Then:

```text
Click Shape A
       ↓
Drag
       ↓
Shape B
       ↓
Release
```

Result:

```text
┌─────────────┐
│   DESIGN    │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│ DEVELOPMENT │
└─────────────┘
```

The connection should remain attached when either object moves.

This is **critical**.

---

# 15. Connection Types

Klyro should support:

### Straight

```text
──────────────→
```

### Curved

```text
────────╮
        ╰────────→
```

### Bezier

User can manipulate control points.

### Elbow / Orthogonal

```text
┌──────────┐
│    A     │
└────┬─────┘
     │
     │
     └─────────────┐
                   │
             ┌─────▼─────┐
             │     B     │
             └───────────┘
```

### Zigzag

```text
──────╲
       ╲────╱
            ╲────────→
```

### Arc

```text
╭──────────────────╮
│                  ╰────→
```

---

# 16. Arrowheads

Connection properties:

```text
Start:
None
Arrow
Circle
Diamond

End:
None
Arrow
Circle
Diamond
```

So users can create:

```text
A ─────────→ B
```

or:

```text
A ←────────→ B
```

---

# 17. Connection Labels

A connection can have text.

Example:

```text
┌───────────┐
│  Design   │
└─────┬─────┘
      │ requires
      ▼
┌───────────┐
│ Frontend  │
└───────────┘
```

Double-click the line:

> requires

The text follows the connection.

---

# 18. Semantic Connections

Klyro can make connections more useful than normal diagramming software.

Types:

```text
Depends On
Blocks
Leads To
Requires
Related To
Part Of
Precedes
Follows
```

Example:

```text
Database
   │
   │ Required by
   ▼
API
```

If these objects represent actual Klyro tasks, the relationship can also become a real task dependency.

---

# 19. Connection Editing

When selected:

```text
Connector

Type
[ Curved ▼ ]

Start
[ None ▼ ]

End
[ Arrow ▼ ]

Stroke
[ 2px ]

Style
[ Solid ▼ ]

Color
[ Navy ]

Label
[ Requires ]

Routing
[ Automatic ]
```

---

# 20. Automatic Routing

This would be a valuable feature.

If two objects move:

```text
A ─────────→ B
```

and the user moves B:

```text
A ────────╮
          │
          └────→ B
```

Klyro automatically routes the connector.

Users can override automatic routing manually.

---

# 21. Connection Points

Shapes should have:

```text
Top
Right
Bottom
Left
Center
```

Custom shapes can have more.

Users can connect:

```text
A.Bottom → B.Top
```

This produces cleaner diagrams.

---

# 22. Freehand Drawing

Add:

**Pen**

The user can draw freely.

Useful for:

- arrows
- sketches
- annotations
- signatures
- architecture diagrams

Pen settings:

```text
Stroke
Width
Opacity
Color
```

---

# 23. Sticky Notes

A dedicated Note tool.

Example:

```text
┌──────────────────────┐
│ NOTE                 │
│                      │
│ Need to confirm API  │
│ requirements.        │
└──────────────────────┘
```

Notes can be:

- moved
- resized
- edited
- colored
- connected
- tagged

---

# 24. Frames

Frames let users organize sections.

```text
┌────────────────────────────────────────────┐
│ AUTHENTICATION                             │
│                                            │
│   ┌─────────┐       ┌───────────┐         │
│   │ Design  │──────→│ Frontend  │         │
│   └─────────┘       └───────────┘         │
│                                            │
└────────────────────────────────────────────┘
```

Frame types:

- Section
- Phase
- Quarter
- Sprint
- Project area
- Architecture layer

---

# 25. Klyro Task Objects

This is where the canvas becomes connected to the rest of Klyro.

User selects:

**Task**

Places it on canvas.

Instead of creating a fake card, Klyro can:

```text
Create new task
OR
Select existing task
```

Example:

```text
┌──────────────────────────────┐
│ KLY-182                      │
│ Setup PostgreSQL             │
│                              │
│ ● In Progress                │
│ High                         │
│ Due Oct 14                   │
│ Fareed                       │
└──────────────────────────────┘
```

This is a **live task object**.

---

# 26. Live Task Objects

If the actual task changes:

```text
In Progress → Done
```

the roadmap card updates.

If the user changes the task due date:

```text
Oct 14 → Oct 16
```

the roadmap card updates.

The canvas should never become stale.

---

# 27. Creating Tasks From the Canvas

User selects a normal shape:

```text
┌─────────────────┐
│ Build API       │
└─────────────────┘
```

Context menu:

> **Convert to Task**

Klyro opens:

```text
Create Task

Title
Build API

Project
Klyro Backend

Priority
High

Due
Oct 18

[Create Task]
```

After creation:

```text
Shape
  ↓
Task
  ↓
KLY-201
```

The shape becomes a live Klyro task card.

---

# 28. Project Objects

Users can place an existing project:

```text
┌───────────────────────────┐
│ Klyro Mobile App          │
│                           │
│ 12 tasks                  │
│ 4 milestones              │
│ 67% complete              │
└───────────────────────────┘
```

Moving/editing the card doesn't alter the project itself; it changes the visual representation.

---

# 29. Milestone Objects

Example:

```text
◆ MVP Launch

Oct 30
```

Milestone cards can connect to tasks.

```text
Task A ──→
Task B ──→ ◆ MVP Launch
Task C ──→
```

---

# 30. Date Objects

The user can select:

**Date**

Then place:

```text
┌──────────────┐
│ OCTOBER 30   │
│ MVP Launch   │
└──────────────┘
```

Date objects can optionally link to:

- tasks
- milestones
- calendar events
- releases

---

# 31. People Objects

Add:

**Person**

Choose a Klyro user.

```text
┌────────────────────┐
│     [Avatar]       │
│                    │
│      Fareed        │
│      Developer     │
└────────────────────┘
```

Useful for:

- team diagrams
- responsibility maps
- project planning
- org charts

---

# 32. Images

Users should be able to:

- upload image
- drag image onto canvas
- resize
- crop
- rotate
- replace
- add border
- round corners

Supported:

- PNG
- JPG/JPEG
- WebP
- SVG

---

# 33. Files

A file can become a canvas object.

Example:

```text
┌────────────────────────┐
│ architecture.pdf       │
│                        │
│ PDF                    │
│ 14 pages               │
└────────────────────────┘
```

Clicking it opens the file.

---

# 34. Links

Users can place external links:

```text
┌──────────────────────┐
│ Figma Authentication │
│ Open ↗               │
└──────────────────────┘
```

---

# 35. Groups

Select multiple objects:

```text
A
B
C
```

Then:

> Group

Now:

```text
┌────────────────────────────┐
│ A     B     C              │
└────────────────────────────┘
```

Moving the group moves all objects.

---

# 36. Ungroup

Right click:

> Ungroup

Returns objects to individual elements.

---

# 37. Lock

Any object can be locked.

```text
🔒 Locked
```

A locked object cannot accidentally move.

Useful for:

- background diagrams
- labels
- frames
- logos
- reference images

---

# 38. Alignment Tools

When multiple objects are selected:

```text
Align

Left
Center
Right

Top
Middle
Bottom

Distribute
Horizontal
Vertical
```

Example:

```text
A
B
C
```

→ distribute vertically evenly.

---

# 39. Smart Guides

When dragging:

```text
      ┆
      ┆
──────┼──────
      ┆
      ┆
```

The system should show alignment guides automatically.

---

# 40. Duplicate

Keyboard:

```text
Ctrl/Cmd + D
```

or context menu:

> Duplicate

Creates a new object with offset position.

---

# 41. Copy & Paste

Support:

```text
Ctrl/Cmd + C
Ctrl/Cmd + V
```

Across:

- same roadmap
- different roadmap
- potentially different Klyro workspaces

For linked objects, ask:

```text
Paste as:

○ Linked object
○ Copy object only
○ Create new task
```

---

# 42. Undo / Redo

Absolutely required.

```text
Ctrl/Cmd + Z
Ctrl/Cmd + Shift + Z
```

Every canvas operation should be undoable.

---

# 43. Canvas Navigation

Bottom toolbar:

```text
−    100%    +    Fit    Grid    Snap
```

Support:

- mouse wheel zoom
- trackpad zoom
- middle-click pan
- space + drag
- zoom to selection
- zoom to fit

---

# 44. Mini Map

For large roadmaps:

```text
┌──────────────────┐
│      ░░░         │
│  ░░░████░░       │
│     ░░░          │
│        ░░░       │
└──────────────────┘
```

Clicking an area navigates there.

This becomes essential for very large roadmaps.

---

# 45. Layers Panel

Optional right-side panel:

```text
LAYERS

▼ Product Launch
   ├── Launch
   ├── Backend
   ├── Frontend
   ├── Authentication
   ├── Dates
   └── Notes
```

Allow:

- reorder
- hide
- lock
- rename

---

# 46. Properties Panel

When selecting an object:

```text
PROPERTIES

Position
X  420
Y  280

Size
W  240
H  120

Rotation
0°

Appearance
Fill
Border
Radius
Opacity

Text
Font
Size
Alignment
```

The user can either manipulate visually or enter exact values.

---

# 47. Context Menu

Right click an object:

```text
┌────────────────────────────┐
│ Edit                       │
│ Duplicate                  │
│ Copy                       │
│ Paste                      │
│ Delete                     │
├────────────────────────────┤
│ Bring Forward              │
│ Bring to Front             │
│ Send Backward              │
│ Send to Back               │
├────────────────────────────┤
│ Group                      │
│ Lock                       │
│ Add Comment                │
├────────────────────────────┤
│ Convert to Task            │
│ Link to Task               │
│ Link to Project            │
│ Link to Milestone          │
└────────────────────────────┘
```

---

# 48. Comments on Canvas

Users should be able to comment on a specific object.

Example:

```text
        ┌──────────────┐
        │ Authentication│
        └──────────────┘
                 💬
```

Clicking the comment marker:

```text
Abdul
Should OAuth be completed before email login?

Fareed
Yes.
```

This makes the canvas collaborative rather than static.

---

# 49. Multi-user Editing

Eventually multiple users can open the same roadmap.

```text
┌──────────────────────────────────────────────┐
│ Fareed    Abdul    Sarah                    │
│   ●         ●       ●                       │
│                                              │
│       Shared Roadmap                         │
│                                              │
└──────────────────────────────────────────────┘
```

Show live cursors:

```text
        ┌─────────────┐
        │ Backend     │
        └─────────────┘
              ↑
          Abdul
```

---

# 50. Collaboration Permissions

Roadmap access:

```text
Viewer
Commenter
Editor
Owner
```

Viewer:

- pan
- zoom
- inspect

Commenter:

- comments
- annotations

Editor:

- move
- create
- delete
- connect
- edit

Owner:

- sharing
- permissions
- delete
- export
- ownership

---

# 51. Roadmap Autosave

At the top:

```text
Saving...
```

Then:

```text
✓ Saved
```

Autosave should happen continuously.

Do not make the user manually save every change.

---

# 52. Version History

Every significant state should be recoverable.

```text
Version History

Today

4:21 PM
Added backend architecture

4:05 PM
Created launch milestone

3:44 PM
Added authentication flow

Yesterday

6:20 PM
Initial roadmap
```

Actions:

```text
View
Restore
Duplicate
```

---

# 53. Roadmap Name

Top-left:

```text
Roadmap: Klyro Product Launch
```

Clicking it allows rename.

Also:

```text
Description
Owner
Created
Last modified
```

---

# 54. Roadmap Templates

When creating:

```text
Create Roadmap

Blank Canvas

Templates

Product Launch
Software Architecture
Startup Roadmap
Project Plan
Marketing Campaign
Study Plan
Career Roadmap
Mind Map
Flowchart
System Architecture
```

Selecting a template places objects onto the canvas.

---

# 55. Background Options

Canvas settings:

```text
Background

○ White
○ Off-white
○ Light gray

Grid

○ None
○ Dots
○ Lines
○ Major/Minor
```

Don't allow crazy backgrounds if Klyro's visual language is supposed to remain enterprise-focused.

---

# 56. Grid

Grid settings:

```text
Grid
ON

Spacing
8px

Major grid
64px

Opacity
Low
```

The grid should disappear or become very subtle when exporting if the user chooses.

---

# 57. Export

The roadmap is fundamentally a structured canvas, but users should be able to export a visual representation.

Your requested formats:

- JPG
- JPEG
- HEIC
- PDF

I would also support:

- PNG
- SVG

because SVG is extremely useful for diagrams.

---

# 58. Export Menu

Top-right:

> **Export**

opens:

```text
Export Roadmap

Format

○ PNG
○ JPG
○ JPEG
○ HEIC
○ PDF
○ SVG

Export Area

○ Entire canvas
○ Current viewport
○ Selected objects
○ Frame

Quality

○ Standard
○ High
○ Print

Options

☑ Include background
☑ Include task information
☑ Include dates
☑ Include Klyro branding

[ Export ]
```

---

# 59. PDF Export

For PDF:

```text
Page Size

A4
A3
A2
A1
Custom

Orientation

Landscape
Portrait

Fit

Entire roadmap
Selected frame
Custom area
```

For huge roadmaps, allow:

> **Multi-page PDF**

Example:

```text
Page 1 — Product Strategy
Page 2 — Architecture
Page 3 — Development
Page 4 — Launch
```

---

# 60. Export Rendering Architecture

Don't screenshot the browser.

Use the underlying canvas data.

```text
Canvas State
     ↓
Renderer
     ↓
┌────┼─────┬──────┐
PDF  SVG   Raster
          │
       JPG/PNG
          │
        HEIC
```

This produces much better quality.

---

# 61. Recommended Technical Architecture

For the visual canvas, you need a proper rendering engine rather than ordinary HTML drag-and-drop.

A strong architecture would be:

```text
Next.js
   │
   ▼
Roadmap Workspace
   │
   ▼
Canvas Engine
   │
   ├── Scene Graph
   ├── Object Manager
   ├── Selection Manager
   ├── Connection Manager
   ├── History Manager
   ├── Viewport Manager
   ├── Collaboration Manager
   └── Export Renderer
```

---

# 62. Canvas Object Model

Everything on the canvas should be an object.

```ts
type CanvasObjectType =
  | "shape"
  | "text"
  | "connector"
  | "task"
  | "project"
  | "milestone"
  | "goal"
  | "date"
  | "note"
  | "image"
  | "file"
  | "link"
  | "frame";
```

Base object:

```ts
interface CanvasObject {
  id: string;
  roadmapId: string;

  type: CanvasObjectType;

  x: number;
  y: number;

  width: number;
  height: number;

  rotation: number;

  zIndex: number;

  locked: boolean;
  hidden: boolean;

  style: CanvasStyle;

  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
```

---

# 63. Shape Object

```ts
interface ShapeObject extends CanvasObject {
  type: "shape";

  shapeType:
    | "rectangle"
    | "roundedRectangle"
    | "circle"
    | "ellipse"
    | "triangle"
    | "diamond"
    | "hexagon"
    | "star";

  text?: string;

  connections: string[];
}
```

---

# 64. Connector Object

```ts
interface ConnectorObject extends CanvasObject {
  type: "connector";

  sourceObjectId: string;
  targetObjectId: string;

  sourceAnchor: AnchorPoint;
  targetAnchor: AnchorPoint;

  connectorType:
    | "straight"
    | "curved"
    | "bezier"
    | "elbow"
    | "orthogonal"
    | "zigzag";

  startArrow:
    | "none"
    | "arrow"
    | "circle"
    | "diamond";

  endArrow:
    | "none"
    | "arrow"
    | "circle"
    | "diamond";

  label?: string;

  controlPoints?: Point[];
}
```

---

# 65. Live Task Object

```ts
interface TaskCanvasObject extends CanvasObject {
  type: "task";

  taskId: string;

  displayMode:
    | "compact"
    | "card"
    | "detailed";
}
```

The task's actual information comes from the task engine.

Don't duplicate the task data into the canvas object.

---

# 66. Canvas Scene

The roadmap can essentially be represented as:

```text
Roadmap
│
├── Canvas settings
│
├── Objects
│    ├── Shape
│    ├── Text
│    ├── Task
│    ├── Date
│    └── ...
│
├── Connections
│
├── Frames
│
└── Comments
```

---

# 67. Persistence

When the user moves something:

```text
Browser state
      ↓
Canvas state
      ↓
Debounced API update
      ↓
Database
```

Don't send a database request for every mouse movement.

For example:

```text
Drag starts
    ↓
Local state updates continuously
    ↓
Drag ends
    ↓
Save final position
```

---

# 68. Real-Time Architecture

For collaborative editing:

```text
User A
   │
   ▼
WebSocket
   │
   ▼
Klyro Realtime Server
   │
   ├─────────────┐
   ▼             ▼
User B          User C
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
```

---

# 69. Conflict Resolution

For simple canvas objects:

```text
Last valid operation
```

can work initially.

For collaborative text and more advanced editing, eventually use a CRDT/operational transformation architecture.

The important thing is to **design the canvas state so collaborative synchronization can be added later without rebuilding the entire roadmap engine**.

---

# 70. Roadmap Database

Core:

```text
Roadmap
RoadmapObject
RoadmapConnection
RoadmapFrame
RoadmapComment
RoadmapVersion
RoadmapShareLink
RoadmapAccess
```

Relationships:

```text
Roadmap
 ├── Objects
 ├── Connections
 ├── Frames
 ├── Comments
 ├── Versions
 └── Access
```

---

# 71. Important Separation

Don't mix the canvas engine with the task engine.

Instead:

```text
                 KLYRO
                   │
          ┌────────┴────────┐
          │                 │
      Task Engine      Canvas Engine
          │                 │
       KLY-182          Object #928
          │                 │
          └────────┬────────┘
                   │
             Relationship
```

The canvas **references** Klyro entities.

This lets you later use the same canvas for:

- architecture
- brainstorming
- organization charts
- product planning
- mind maps

without making every canvas object a task.

---

# 72. Complete User Flow

The experience should ultimately be:

```text
Create Roadmap
      ↓
Name Roadmap
      ↓
Open Full-Screen Workspace
      ↓
Blank Infinite Canvas
      ↓
Tools
      │
      ├── Shapes
      ├── Text
      ├── Lines
      ├── Connectors
      ├── Notes
      ├── Images
      ├── Frames
      └── Klyro Objects
              │
              ├── Tasks
              ├── Projects
              ├── Milestones
              ├── Goals
              └── Dates
      ↓
Drag objects anywhere
      ↓
Connect objects
      ↓
Edit labels
      ↓
Move / resize / rotate
      ↓
Create real Klyro relationships
      ↓
Share roadmap
      ↓
Collaborate
      ↓
Autosave
      ↓
Version history
      ↓
Export
      ↓
JPG / JPEG / HEIC / PDF / PNG / SVG
```

---

# 73. Example: Building a Real Software Roadmap

A user starts with a blank canvas.

They select **Frame**:

```text
┌──────────────────────────────────────────────┐
│ PRODUCT LAUNCH                               │
│                                              │
│                                              │
└──────────────────────────────────────────────┘
```

They select **Shape → Rounded Rectangle**.

Create:

```text
┌─────────────────┐
│ Product Idea    │
└─────────────────┘
```

Then another:

```text
┌─────────────────┐
│ UX Design       │
└─────────────────┘
```

Then:

```text
┌─────────────────┐
│ Development     │
└─────────────────┘
```

Then:

```text
┌─────────────────┐
│ Testing         │
└─────────────────┘
```

Then:

```text
┌─────────────────┐
│ Launch          │
└─────────────────┘
```

Connect them:

```text
Product Idea
      │
      ▼
UX Design
      │
      ▼
Development
      │
      ▼
Testing
      │
      ▼
Launch
```

Then they select **Development**:

> Convert to Task

Klyro creates:

```text
KLY-301
Development
```

They add:

```text
KLY-302
Authentication
```

and:

```text
KLY-303
Payments
```

Now the visual diagram is connected to the actual task system.

---

# 74. This Is the Differentiator

The important thing I would preserve throughout the implementation is this:

**Klyro's roadmap isn't merely a drawing.**

It has two layers.

### Visual layer

```text
Shapes
Lines
Text
Images
Frames
Notes
Layout
```

### Klyro intelligence layer

```text
Tasks
Projects
Milestones
People
Dates
Calendar
Dependencies
Comments
Files
Development
```

So you can have:

```text
             VISUAL CANVAS
                  │
       ┌──────────┼───────────┐
       ▼          ▼           ▼
     Shape      Task        Milestone
       │          │             │
       │          ▼             │
       │       Calendar         │
       │          │             │
       └──────────┼─────────────┘
                  ▼
              Project
                  │
                  ▼
            Development
                  │
                  ▼
               Deploy
```

That is what would make this substantially more interesting than a normal roadmap feature.

And I would make **the canvas the dominant workspace**, with the **Tools button opening the complete creation system**, rather than permanently displaying dozens of controls. The user gets a clean workspace by default and a very powerful diagramming environment when they need it.