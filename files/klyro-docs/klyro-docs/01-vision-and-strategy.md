# 01 — Vision & Strategy

_Source: PDF sections 1, 2, 7, 19, 20_

**Decision status:** Finalized strategic direction
**Purpose:** Capture the decisions that should guide product design and engineering from this point forward.

## 1. Final Strategic Decision

Klyro will stop treating Git hosting and GitHub replacement as its core product goal. The product will instead own the layer around software development: planning, project execution, roadmaps, tasks, collaboration, meetings, files, AI context, and the relationships between those things and external development/deployment platforms.

**Core positioning:** Klyro connects the work around the code. GitHub, GitLab and Bitbucket remain code infrastructure; Vercel, Netlify and Cloudflare remain deployment infrastructure; Klyro coordinates and contextualizes the work.

## 2. Product North Star

Klyro should answer:

> What are we building? Why? Who owns it? What is blocked? What was discussed? Which code change implements it? What deployment contains it? Is it ready? What remains before launch?

The central differentiator is the **project graph**:

```mermaid
flowchart LR
  R[Roadmap] --> M[Milestone] --> T[Task] --> D[Design / Meeting]
  D --> DEV[Development] --> PR[Pull Request] --> CI[CI]
  CI --> PV[Preview] --> PROD[Production] --> REL[Release]
```

## 7. The Golden Klyro Workflow

```mermaid
flowchart LR
  A[Idea] --> B[Roadmap] --> C[Milestone] --> D[Task] --> E[Design]
  E --> F[Meeting / Discussion] --> G[Development]
  G --> H["GitHub / GitLab / Bitbucket"] --> I[Pull Request]
  I --> J[Review / CI] --> K[Deployment Preview] --> L[Production]
  L --> M[Release] --> N[Completion]
```

Klyro's job is to keep this chain connected and understandable without forcing teams to abandon the tools they already use.

## 19. Definition of Success

The first major success criterion is **not** the number of Git commands Klyro can execute. It is whether a software team can open Klyro and understand the complete state of a project without manually checking multiple systems.

- A task can be traced to its design, discussion, code change and deployment.
- A roadmap can be traced to the work actually being delivered.
- Project blockers are visible and actionable.
- External development and deployment systems update Klyro automatically.
- AI can explain project state using permission-aware context.
- Teams can continue using the tools they already trust.

## 20. Final Product Principle

Klyro does not need to replace GitHub to become essential. Its opportunity is to become the place where GitHub, Vercel, Figma, Slack, meetings, tasks, roadmaps and project decisions make sense together.

**Finalized direction: Plan it. Discuss it. Build it. Ship it. Understand it.**
