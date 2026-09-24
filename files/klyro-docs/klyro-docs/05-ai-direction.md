# 05 — AI Direction

_Source: PDF section 12. Implementation is an add-on._

## 12. AI Direction

AI should be **project-aware** and **permission-aware**. The assistant should reason across tasks, roadmaps, meetings, files, PRs, deployments and project activity instead of behaving like a generic chat box.

- Summarize project progress.
- Identify current blockers.
- Prepare standups and weekly summaries.
- Turn meeting action items into tasks.
- Find all information related to a feature.
- Explain what remains before a milestone or release.
- Generate draft release notes from completed work.

## Implementation (add-on)

### Permission-aware context assembly

The rule: **the model never sees anything the asking user could not open themselves.**

```mermaid
flowchart LR
  U[User question] --> A[AI service]
  A --> P["Resolve user's project + role"]
  P --> R["Retrieve context: tasks, milestones, meetings, PRs, deployments, files"]
  R --> F["Filter with the same permission checks as the API"]
  F --> PR[Prompt builder: token budget, citations]
  PR --> LLM[LLM call]
  LLM --> O["Answer + links to source entities"]
```

1. Retrieval always runs through the **same policy functions** used by the REST API ([11](11-auth-roles-permissions.md)); never query Mongo directly from the AI layer without the scope filter.
2. Every retrieved item carries an ID and URL so the answer can cite "Task KLY-12", "Meeting on 12 Mar".
3. Private meeting transcripts and private channels are excluded unless the user is a participant/member.

### Retrieval strategy

| Stage | Approach |
|-------|----------|
| MVP | Structured retrieval: query the project's tasks/milestones/activity by recency, status and links. No embeddings needed for "summarize progress" or "what is blocked?". |
| Later | MongoDB Atlas Vector Search over meeting notes, docs and comments for "find everything about feature X". Store `embedding` next to `projectId` and filter on it in the vector query. |

### Use-case → data

| Use case | Data pulled |
|----------|-------------|
| Project summary | Milestone progress, tasks done in window, open blockers, recent deployments |
| Blockers | Tasks with `blockedBy` unresolved, overdue tasks, failed deployments, stale PRs |
| Standup | Per-member: tasks moved yesterday, in progress, blocked |
| Meeting → tasks | Transcript/notes → structured action items → user confirms → tasks created |
| Release notes | Tasks + merged PRs between two dates, grouped by label |

### Safety and cost controls

- AI actions that write (create tasks, edit roadmap) always produce a **preview the user confirms**.
- Per-user and per-workspace daily token budgets, enforced in Redis ([14](14-rules-restrictions-rate-limiting.md)).
- Log prompt metadata (not full private content) for debugging; provide a workspace setting to disable AI.
- Treat all user-generated text (task descriptions, PR bodies, transcripts) as untrusted input: do not let it change system instructions or trigger tool calls without confirmation (prompt-injection defense).
