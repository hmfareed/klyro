# 20 — Roadmap Builder, Diagrams, Icons & Export

_Add-on. The roadmap is in the PDF MVP ("Visual milestones, feature planning, dependencies and delivery windows"). This file specifies how to create roadmaps as diagrams, use icons, and download them. Phase: builder + PNG/SVG P0; PDF, share links, Mermaid export P1._

## 1. Goals

1. Create a roadmap visually in minutes (drag, resize, connect).
2. Keep it **connected to real work**: items roll up progress from milestones and tasks (the PDF's "roadmap can be traced to the work actually being delivered").
3. Present it well: icons, colors, lanes, legend.
4. Download or share it: PNG, SVG, PDF, Mermaid text, JSON, and a read-only link.

## 2. Item types and default icons

Icons come from a **curated set of Lucide icons** (`lucide-react`). The database stores the icon **key** (string), never SVG markup, so icons stay consistent and safe.

| Type | Meaning | Default icon (Lucide) | Shape in diagram |
|------|---------|-----------------------|------------------|
| `milestone` | Key delivery point with a date | `flag` | Diamond marker on the timeline |
| `epic` | Large body of work (multi-week) | `layers` | Wide bar |
| `feature` | Deliverable feature | `sparkles` | Bar |
| `release` | Versioned release / launch | `rocket` | Pill with version label |
| `checkpoint` | Review, demo, decision gate | `check-circle` | Small circle marker |
| `note` | Annotation/label | `sticky-note` | Text box |

Curated icon picker groups (about 60 icons total): Product (`rocket, flag, target, package, sparkles, star`), Engineering (`code, git-branch, git-pull-request, bug, wrench, server, database, cloud, shield, lock`), Design (`palette, figma, pen-tool, layout`), People (`users, user-check, message-square, video, calendar`), Status (`check-circle, alert-triangle, clock, pause-circle, x-circle`), Business (`dollar-sign, trending-up, megaphone, globe, mail`).

Colors are **tokens** (`slate, blue, violet, green, amber, red, pink, teal`) mapped to CSS variables so light/dark themes and exports stay consistent.

Status styling: planned (outlined), in progress (solid + progress fill), done (check overlay), at risk (amber dot), blocked (red dot + hatch).

## 3. Data model (see [10](10-database-schema.md))

```ts
type RoadmapItem = {
  _id: string; roadmapId: string; projectId: string;
  type: 'milestone' | 'epic' | 'feature' | 'release' | 'checkpoint' | 'note';
  title: string; description?: string;
  laneId: string;
  start: string;               // ISO date
  end?: string;                // omitted for point items
  status: 'planned' | 'in_progress' | 'done' | 'at_risk' | 'blocked';
  icon: string;                // e.g. 'rocket' (must be in ICON_KEYS)
  color: string;               // token key
  dependsOn: { itemId: string; type: 'finish_to_start' | 'start_to_start' }[];
  milestoneId?: string;        // rollup source
  taskFilter?: { labelIds?: string[]; milestoneId?: string };
  position?: { x: number; y: number };   // graph view only
  progressOverride?: number;   // 0-100, optional
};
type Roadmap = {
  _id: string; projectId: string; name: string;
  lanes: { id: string; name: string; color: string; order: number }[];   // e.g. Frontend, Backend, Design, Launch
  viewDefaults: { mode: 'timeline' | 'graph' | 'board'; zoom: 'week' | 'month' | 'quarter'; showDependencies: boolean; showIcons: boolean; showProgress: boolean };
  theme: 'light' | 'dark' | 'print';
  shareEnabled: boolean; shareToken?: string; version: number;
};
```

Validation: `end >= start`; dependency graph must be acyclic (check on write with a DFS, or `$graphLookup` when items are many); icon key must exist in `ICON_KEYS`; max items per roadmap by plan.

## 4. Views

| View | Library approach | Use |
|------|------------------|-----|
| **Timeline / Gantt** (default) | Custom SVG/HTML grid (columns per week/month/quarter, lanes as rows), drag & resize with pointer events (or `dnd-kit`) | Planning delivery windows |
| **Graph / flow** | `@xyflow/react` (React Flow) with custom nodes (icon + title + progress) and edges for dependencies; auto-layout via `dagre` or `elkjs` | Understanding dependencies and the project graph |
| **Board by period** | Columns Now / Next / Later (or quarters) | Stakeholder-friendly, low precision |

All three read the same `roadmapItems`, so switching view never loses data.

### Timeline layout math

```ts
const DAY_PX = { week: 28, month: 6, quarter: 2 }[zoom];
const x = (date: Date) => differenceInDays(date, rangeStart) * DAY_PX;
const width = (item) => Math.max(item.end ? x(item.end) - x(item.start) : 0, MIN_BAR);
const y = (laneIndex) => HEADER_H + laneIndex * LANE_H;      // stack overlapping items within a lane into sub-rows
```

Overlap handling: greedy interval packing within each lane assigns `subRow` so bars do not collide.

## 5. Creating a roadmap: step-by-step flow

```mermaid
flowchart TD
  A[Plan > Roadmap > New roadmap] --> B["Name + template: Product launch / MVP / Quarterly / Blank"]
  B --> C["Lanes: rename, add (Frontend, Backend, Design, Launch), reorder, color"]
  C --> D["Add items: click on timeline, or +Item, or drag from milestone/task sidebar"]
  D --> E["Edit in side panel: type, title, icon, color, dates, status, lane"]
  E --> F["Draw dependencies: drag from item handle to another item"]
  F --> G["Link work: attach milestone or task filter -> progress auto-fills"]
  G --> H["Auto-save with optimistic updates + realtime sync for collaborators"]
  H --> I["Preview export, share link, or download"]
```

Interactions:
- Click empty space to create; drag bar to move; drag edges to resize; `Shift` + drag for snapping off; arrow keys to nudge; `Delete` to remove; `Ctrl/Cmd+Z` undo (client-side history stack; server keeps `roadmapSnapshots`).
- "Import from project": one click creates items for each milestone (and optionally epics/labels), placing them by due dates.
- Bulk edit: multi-select and change lane/color/status.
- Collaborative editing: last-write-wins per item field with realtime updates on `project:{id}`; show collaborator cursors (P2). Conflict handling: server versioning (`item.version`) and toast on conflict.
- Accessibility: every item reachable by keyboard, aria labels ("Beta launch, milestone, due 30 Jun, 60% complete"), non-color status indicators (icons/patterns).

## 6. Progress rollup

```
itemProgress =
  progressOverride                                  // if set
  ?? milestone.progress.percent                     // if milestoneId
  ?? percentDone(tasks matching taskFilter)         // if filter
  ?? (status === 'done' ? 100 : 0)
```

Worker recomputes when tasks change (same pipeline as project progress, [19](19-project-settings-and-management.md)). Items show a progress fill and a status dot; the roadmap header shows overall completion and "days remaining".

## 7. Export and download

### 7.1 Formats

| Format | How | Use | Phase |
|--------|-----|-----|-------|
| **PNG** | Client: `html-to-image` `toPng` on the roadmap canvas at 2× pixel ratio | Slides, chat, docs | P0 |
| **SVG** | Client: `toSvg`, or generate SVG directly from layout data (cleaner, crisp text) | Editable in Figma/Illustrator, web | P0 |
| **PDF** | Client `jsPDF` (from PNG/SVG) for simple cases; **server render with Playwright** of a print route for high quality & multi-page | Stakeholders, printing | P1 |
| **Mermaid** (`.mmd` / copy) | Generate `gantt` or `flowchart` text from data | Paste into GitHub README, Notion, docs | P1 |
| **JSON** | Serialized roadmap + items (versioned schema) | Backup, import into another project | P0 |
| **CSV** | Items table | Spreadsheet users | P1 |
| **Public link** | Read-only page from `roadmapSnapshots` via `shareToken` | Clients, community | P1 |
| **Embed** | `<iframe>` of the public link | Docs, website | P2 |

### 7.2 Export dialog options

Range (all / date range / selected lanes) · Theme (light / dark / print-friendly) · Size (fit / A4 / 16:9 / custom) · Include legend · Include progress · Include dependencies · Show icons · Title + subtitle + date stamp · Watermark (Free plan) · Scale (1×/2×/3×).

### 7.3 Download flow

```mermaid
sequenceDiagram
  actor U as User
  participant UI as Roadmap UI
  participant API as API
  participant PR as Print renderer (Playwright)
  U->>UI: Click Export, pick format + options
  alt PNG / SVG / JSON / Mermaid
    UI->>UI: Render off-screen at export size, generate file in browser
    UI-->>U: Browser download (roadmap-project-2025-06-01.png)
  else PDF (high quality) / large roadmap
    UI->>API: POST /roadmaps/:id/export {format: pdf, options}
    API->>API: permission + rate limit (roadmap.export)
    API->>PR: render /print/roadmaps/:id?token=... (headless)
    PR-->>API: PDF buffer
    API-->>UI: signed download URL (expires in minutes)
    UI-->>U: Download
  end
```

### 7.4 PNG export from a React Flow graph (client)

```ts
import { toPng } from 'html-to-image';
import { getNodesBounds, getViewportForBounds, useReactFlow } from '@xyflow/react';

export function useExportGraphPng() {
  const { getNodes } = useReactFlow();
  return async (opts = { width: 2400, height: 1400, background: '#ffffff' }) => {
    const bounds = getNodesBounds(getNodes());
    const vp = getViewportForBounds(bounds, opts.width, opts.height, 0.5, 2, 0.1);
    const el = document.querySelector('.react-flow__viewport') as HTMLElement;
    const dataUrl = await toPng(el, {
      backgroundColor: opts.background,
      width: opts.width,
      height: opts.height,
      style: {
        width: `${opts.width}px`,
        height: `${opts.height}px`,
        transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.zoom})`,
      },
    });
    const a = document.createElement('a');
    a.download = `roadmap-${Date.now()}.png`;
    a.href = dataUrl;
    a.click();
  };
}
```

React Flow's helper names and signatures have changed across versions; confirm against the current `@xyflow/react` docs ("download image" example) when implementing.

### 7.5 Timeline export tips (custom SVG)

- Render the timeline as a **single `<svg>`** whose size is computed from date range × lanes. Then SVG export is just serialization, and PNG is `svg → canvas → toBlob`.
- Inline fonts/CSS variables into the exported SVG (html-to-image has `fontEmbedCSS` and style inlining; test fonts and icons in the exported file).
- Draw Lucide icons by embedding their path data (import `icons` from `lucide` or render `lucide-react` to static markup) so exports do not depend on external assets.
- Cross-origin images (avatars) taint canvases; proxy them through your domain or convert to data URLs before export.

```ts
function downloadSvg(svgEl: SVGSVGElement, filename: string) {
  const xml = new XMLSerializer().serializeToString(svgEl);
  const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${xml}`], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: filename }).click();
  URL.revokeObjectURL(url);
}
```

### 7.6 Mermaid export

```ts
export function roadmapToMermaidGantt(r: Roadmap, items: RoadmapItem[]) {
  const lines = ['gantt', `  title ${escape(r.name)}`, '  dateFormat  YYYY-MM-DD', '  axisFormat  %b %d'];
  for (const lane of [...r.lanes].sort((a, b) => a.order - b.order)) {
    lines.push(`  section ${escape(lane.name)}`);
    for (const it of items.filter(i => i.laneId === lane.id)) {
      const tags = [it.status === 'done' ? 'done' : it.status === 'in_progress' ? 'active' : '', it.type === 'milestone' ? 'milestone' : '']
        .filter(Boolean).join(', ');
      const id = `i${it._id.slice(-6)}`;
      const start = it.start.slice(0, 10);
      const end = (it.end ?? it.start).slice(0, 10);
      lines.push(`  ${escape(it.title)} :${[tags, id, start, end].filter(Boolean).join(', ')}`);
    }
  }
  return lines.join('\n');
}
const escape = (s: string) => s.replace(/[:;#]/g, ' ');
```

Mermaid `gantt` cannot render Klyro icons or custom colors; treat it as a lightweight text export for READMEs. A `flowchart` export is generated similarly from the dependency edges.

### 7.7 Server-side PDF (Playwright)

- Create a `/print/roadmaps/[id]` route that renders the roadmap at fixed size using a short-lived signed token (no session cookie needed), print CSS (`@page { size: A4 landscape; margin: 12mm }`), and `page.pdf({ printBackground: true })`.
- Run in the worker service (not on Vercel serverless, where browser binaries and timeouts are painful). Queue the job, store the PDF in R2 with a short-lived signed URL, notify the user when ready.
- Limits: `roadmap.export` rate limit; max items per export; timeout 30 s.

## 8. Sharing

- **Share link:** `/r/[shareToken]` is a **snapshot** (`roadmapSnapshots`) or live view (owner's choice). Token is random (≥ 128 bits), revocable, optionally expiring, optionally password protected (P2).
- Public projects can show the roadmap on the project page when `publicRoadmap` is on ([17](17-social-following-and-home-feed.md)).
- Shared view hides private fields (task titles if `publicTasks` is off, internal notes, assignee names if configured) via a **redaction step** applied when the snapshot is built.
- Include OpenGraph image generation (`next/og`) so links unfurl nicely in Slack/Twitter.

## 9. Templates

| Template | Lanes | Sample items |
|----------|-------|--------------|
| MVP launch | Product, Frontend, Backend, Launch | Discovery → Design → Alpha → Beta → Launch |
| SaaS quarterly | Growth, Product, Platform, Quality | OKR-aligned epics with milestones |
| Open-source release | Core, Docs, Community | RFC → Implementation → RC → Release |
| Agency project | Design, Dev, QA, Client review | Kickoff → Wireframes → Build → UAT → Handover |

Templates are JSON files in the repo, instantiated with dates shifted from the project's start date.

## 10. Roadmap ↔ rest of Klyro

| Link | Behavior |
|------|----------|
| Milestone → item | Creating a milestone offers "Add to roadmap"; changing dates syncs both ways |
| Task → item | Task filter rollup; opening an item lists linked tasks |
| PR / Deployment → item | Release items show linked PRs and production deployment status ([03](03-integration-strategy.md)) |
| Meeting → item | Decisions can create/update roadmap items (AI suggestions confirm-first) |
| AI | "Explain what remains before milestone X" reads item + tasks ([05](05-ai-direction.md)) |
| Activity | Every roadmap edit is recorded ("Sara moved 'Beta' from 12 Jun to 26 Jun") |

## 11. Performance and quality

- Virtualize rows for roadmaps with > 300 items; memoize item components.
- Debounce drag persistence (save on drop, not on every move).
- Snapshots: save automatically on export/share and on demand ("Save version"); keep last 50.
- Test: golden-image tests for exports (Playwright screenshot compare), unit tests for layout math and cycle detection, a11y tests for keyboard operations.
