# AI Assistant

## Purpose
Reduce the work of managing work. The assistant answers questions about the org's data, drafts and summarizes, and proposes changes that the user approves.

## Entry points
- Sidebar page `/ai`: full conversation with history.
- Slide-over from any page (`Cmd+J`) with the current page as context (project, task, roadmap).
- Inline actions: "Summarize" on a task, "Generate tasks" on a meeting note, "Draft status update" on a project.

## Capabilities
| Tier | Capability | Examples |
|---|---|---|
| P0 | Q&A over accessible data | "What is overdue in Payments?" "What did Sara finish this week?" |
| P0 | Summaries | Task thread, project status, sprint/week, meeting notes |
| P1 | Draft and create | Break an epic into tasks, write acceptance criteria, create tasks from meeting notes |
| P1 | Planning help | Suggest milestone dates, detect risks, estimate from similar past tasks |
| P1 | Triage | Suggest assignee, priority, labels, duplicates |
| P2 | Reports | Weekly exec digest, roadmap narrative, retro |
| P2 | Agents | Automations that run on triggers with approval rules |

## Architecture
```mermaid
flowchart LR
  UI --> ORCH[AI Orchestrator]
  ORCH --> POL[Permission filter]
  ORCH --> RET[Retrieval - pgvector + search]
  ORCH --> TOOLS[Tool layer - same service APIs]
  ORCH --> LLM[Model gateway]
  TOOLS --> SVC[Core services]
  RET --> DB[(Embeddings)]
```
- **Retrieval** only over content the asking user may read (permission filter applied at query time, not only at index time).
- **Tools** are the same service-layer functions the UI uses (`createTask`, `updateMilestone`), so RBAC and audit apply automatically.
- **Model gateway**: provider-agnostic, per-org model policy, prompt/response logging with redaction, timeouts, fallbacks, cost metering.

## Safety and trust
1. **Propose, then confirm**: any write shows a diff/preview card (Confirm / Edit / Cancel). Stored as `ai_actions` with status.
2. Cite sources: each answer links to the tasks/projects it used.
3. No training on customer data; data-processing terms stated in Settings. Admin can disable AI per org or per space.
4. Prompt-injection defense: treat task/comment content as data, never as instructions; tools limited to the user's scope.
5. Rate and spend limits per org and user; clear messaging when hit.
6. Audit every AI-initiated change with `actor = user, via = ai`.

## UX details
Streaming responses, suggested prompts based on page, feedback (thumbs), conversation history with search, "Copy to task/comment", empty state with 4 starter prompts.

## Metrics
Weekly active AI users, acceptance rate of proposed actions, time saved (self-reported), answer thumbs-up rate, cost per active user.
