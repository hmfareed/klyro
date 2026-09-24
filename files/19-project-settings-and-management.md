# 19 — Project Settings & Management (Full Flow)

_Add-on. Covers: creating and configuring a project, inviting members, setting rules, distributing tasks, timers and time tracking, and checking progress. Members, permissions, rules, automations and integrations are the PDF's "Settings" tab._

## 1. Settings map

```
Project > Settings
├─ General          name, key, icon, color, description, tags, dates, status
├─ Visibility       private / workspace / public + what public shows
├─ Members          list, roles, capacity, remove, transfer ownership
├─ Invitations      email invites, invite links, join requests
├─ Rules            workflow and quality rules, WIP limits, code of conduct
├─ Distribution     how tasks get assigned
├─ Timers           time tracking, deadlines, pomodoro, idle rules
├─ Progress         how progress is calculated, health thresholds, reports
├─ Integrations     GitHub, Vercel, Figma, Slack
├─ Automations      WHEN / IF / THEN rules
└─ Danger zone      archive, transfer, delete
```

Access: owner and maintainers (see [11](11-auth-roles-permissions.md)). Every change writes an activity event and an audit trail entry visible to members ("Sara changed rule: require PR link to close tasks").

## 2. Project creation flow

```mermaid
flowchart TD
  A[New project] --> B["Basics: name, key, description, icon, tags"]
  B --> C["Template: Blank / Web app / API / Mobile / Open source"]
  C --> D["Visibility"]
  D --> E["Dates: start, target launch"]
  E --> F[Create]
  F --> G["System actions"]
  G --> G1["Owner as projectMember"]
  G --> G2["Default statuses + labels"]
  G --> G3["#general channel"]
  G --> G4["Empty roadmap with default lanes"]
  G --> G5["Default rules and timer settings"]
  F --> H["Setup checklist: invite members, create milestones, connect GitHub, schedule kickoff meeting"]
```

Project key (`KLY`) is unique per workspace, uppercase 2–5 letters; changing it later rewrites display keys only (IDs remain by number).

## 3. Inviting members (full flow)

### 3.1 Ways to add people

| Method | Use | Notes |
|--------|-----|-------|
| Email invite | Specific person | Single use, bound to email, expires in 7 days |
| Invite link | Many people | Role fixed, `maxUses`, expiry, can be revoked; optionally requires approval |
| Add existing workspace member | Fast internal add | Immediate, no accept step |
| Join request (public projects) | Community contributors | Applicant writes a message; maintainer approves |
| Bulk import (CSV) | Onboarding a team | P2 |

### 3.2 States

```mermaid
stateDiagram-v2
  [*] --> Pending: invite created
  Pending --> Accepted: user accepts
  Pending --> Expired: past expiresAt
  Pending --> Revoked: maintainer cancels
  Accepted --> [*]
  Expired --> Pending: resend (new token)
```

### 3.3 Server logic (accept)

1. Hash the presented token, find `invitations` with `status: 'pending'` and `expiresAt > now`.
2. Verify user email matches (email invites), or `usedCount < maxUses` (link invites).
3. Check plan limits: workspace seats and project members ([14](14-rules-restrictions-rate-limiting.md)).
4. **Transaction:** create `projectMembers` (and `workspaceMembers` as `guest`/`member` if not already), increment `usedCount`, mark accepted, write activity + notification.
5. If project rules require **code of conduct acceptance**, show it before step 4 and store the acceptance timestamp on the member.

### 3.4 Roles at invite time
Choose role (`maintainer`, `contributor`, `viewer`), optional title, capacity (hours/week), skills, and starting message. Only owners can invite maintainers.

### 3.5 Managing members
- Change role, set capacity, add skills, deactivate, remove.
- **Remove flow:** show open tasks of the member → choose "unassign", "reassign to…" or "leave as is"; stop active timer; remove from channels; keep history.
- **Leave flow:** same, initiated by the member; the last owner cannot leave.
- **Transfer ownership:** new owner must be a maintainer, accepts via notification, old owner re-authenticates.

## 4. Rules

Rules are structured settings, validated by Zod, stored on `project.rules`, and enforced in the service layer (not only in the UI).

```ts
project.rules = {
  conduct: { required: true, text: '...markdown...', version: 2 },
  membership: {
    joinPolicy: 'invite_only' | 'request' | 'open',   // 'open' only for public projects
    defaultRole: 'contributor',
    requireVerifiedEmail: true,
    requireProfileComplete: false,
  },
  tasks: {
    whoCanCreate: 'members' | 'maintainers',
    contributorsEditOnlyOwn: true,
    requireAssigneeToStart: true,
    requireDueDate: false,
    requireEstimate: false,
    requirePRLinkToClose: true,        // needs GitHub integration
    requireReviewBeforeDone: true,     // maintainer approval or PR review
    definitionOfDone: ['Tests pass', 'Docs updated'],   // checklist added to tasks
    wipLimitPerMember: 3,              // max in-progress tasks per person
    wipLimitPerStatus: { in_progress: 10, in_review: 8 },
    blockOnUnresolvedDependencies: true,
    autoUnblockOnDependencyDone: true,
  },
  communication: {
    channelPostingRole: 'contributor',
    mentionAllRole: 'maintainer',
    meetingsCreatedBy: 'members',
  },
  timers: { /* see section 6 */ },
  publicVisibility: { publicRoadmap: true, publicTasks: false, publicMembers: true, publicActivity: false },
};
```

### 4.1 Enforcement examples

| Rule | Where checked | User feedback |
|------|--------------|---------------|
| `wipLimitPerMember` | Moving task to In Progress | "You already have 3 tasks in progress. Finish or move one first" (maintainers can override with reason) |
| `requirePRLinkToClose` | Setting status Done | Blocked with "Link a merged PR" unless override by maintainer |
| `blockOnUnresolvedDependencies` | Start task | Lists the blocking tasks |
| `contributorsEditOnlyOwn` | Update task | 403/404 per privacy |
| `conduct.required` | Accept invite, join request | Modal with checkbox; version bump requires re-acceptance |

### 4.2 UI for rules
- Toggles and number inputs grouped by area; each with a one-line explanation and an "affects" note.
- **Preview impact** before saving stricter rules ("12 tasks currently violate this rule").
- Rule changes are versioned (`rulesVersion`) and announced to members in the project channel.
- Maintainer overrides always require a reason and are logged.

## 5. Task distribution (assigning work)

### 5.1 Modes

| Mode | How it works | Best for | Phase |
|------|-------------|----------|-------|
| **Manual** | Maintainer/creator assigns | Small teams | P0 |
| **Self-claim pool** | Unassigned tasks in "Ready" are claimable by contributors (respecting WIP limit); claim locks the task to the claimer | Open source, autonomous teams | P0/P1 |
| **Round-robin** | New unassigned tasks rotate among eligible members | Support/bug triage | P1 |
| **Least loaded** | Assign to member with lowest open workload (by hours or count) relative to capacity | Balanced teams | P1 |
| **Skill match** | Match task labels/skills to member skills, then least loaded | Larger teams | P2 |
| **Suggest only (AI)** | AI proposes assignee with reasons; human confirms | Any | P2 |

Modes are per project (with optional per-label override). Distribution never assigns to inactive, suspended, off-duty or over-capacity members unless forced by a maintainer.

### 5.2 Bulk distribution flow (maintainer)

```mermaid
flowchart TD
  A["Select tasks (backlog, milestone, or filter)"] --> B[Click Distribute]
  B --> C{Mode}
  C --> C1[Manual: assign in bulk to chosen people]
  C --> C2[Auto: round-robin / least loaded / skill match]
  C2 --> D["Preview table: task -> assignee, reason, load after"]
  C1 --> D
  D --> E["Adjust: drag between people, exclude members"]
  E --> F[Confirm]
  F --> G["Transaction: set assignees, activity events, notifications"]
  G --> H["Workload chart updated"]
```

### 5.3 Workload view
For each member: open tasks, estimated hours vs capacity, overdue count, tasks by priority. Color-coded (green under 80%, amber 80–100%, red over). Used by the least-loaded algorithm and the AI standup.

### 5.4 Least-loaded algorithm (sketch)

```ts
function pickAssignee(task, members) {
  const eligible = members.filter(m =>
    m.status === 'active' && m.role !== 'viewer' &&
    m.wipCount < project.rules.tasks.wipLimitPerMember &&
    (m.loadHours + (task.estimateHours ?? 2)) <= m.capacityHoursPerWeek * 1.0 &&
    !isOnLeave(m, task)
  );
  if (!eligible.length) return null;                    // stays in pool, maintainer notified
  return eligible.sort((a, b) => (a.loadHours / a.capacityHoursPerWeek) - (b.loadHours / b.capacityHoursPerWeek))[0];
}
```

### 5.5 Claiming safely (avoid double-claim)

```ts
const res = await Task.updateOne(
  { _id, projectId, assigneeIds: { $size: 0 }, status: { $in: ['todo'] } },
  { $set: { assigneeIds: [userId], claimedBy: userId, claimedAt: new Date() } }
);
if (res.modifiedCount === 0) throw new ConflictError('Already claimed');
```

### 5.6 Reassignment and unassignment
- Assignee can "release" a claimed task back to the pool (with optional reason); repeated releases are visible to maintainers.
- Tasks untouched for N days after claim (`staleClaimDays`) trigger a reminder, then auto-release.
- When a member is removed or goes inactive, their tasks are flagged for redistribution.

## 6. Timers & time tracking

### 6.1 Timer types

| Type | Purpose |
|------|---------|
| **Task timer** | Start/stop tracking time on a task (server-authoritative) |
| **Manual time entry** | Log time after the fact (with note); can be disabled by rule |
| **Pomodoro / focus session** | Focus (e.g. 25 min) + break; optionally logs to the task |
| **Countdown / deadline timers** | Visible countdown for milestone, sprint end, task due date; notifications at thresholds |
| **Sprint / timebox timer** | Fixed period (e.g. 2 weeks) with start/end; progress and burndown tied to it |
| **Meeting timer** | Agenda item time budgets in meetings ([16](16-video-calls-and-meetings.md)) |

### 6.2 Settings

```ts
project.timerSettings = {
  enabled: true,
  allowManualEntries: true,
  requireTimerToStartTask: false,      // auto-start timer when moving to In Progress
  autoStopOnDone: true,
  idleMinutes: 15,                     // prompt then auto-stop after idle
  maxSessionHours: 8,                  // safety auto-stop
  roundingMinutes: 0,                  // 0, 5, 15
  billableDefault: false,
  pomodoro: { focusMin: 25, shortBreakMin: 5, longBreakMin: 15, cyclesBeforeLong: 4 },
  deadlineAlerts: ['7d', '1d', '4h', 'overdue'],
  sprint: { lengthDays: 14, startDay: 'monday', autoRollover: true },
};
```

### 6.3 How timers work (server-authoritative)

- Never trust client clocks. Starting a timer creates `timeEntries { startedAt: serverNow, endedAt: null }`; the UI counts up from `startedAt`.
- **One active timer per user** across all projects: partial unique index on `{userId}` where `endedAt: null`. Starting a new one prompts to stop the previous.
- Stopping sets `endedAt` and `durationSec`, then `$inc`s `task.spentSeconds` (worker rolls up project and member totals).
- The header shows a global running timer with task key and quick stop.

```mermaid
sequenceDiagram
  participant U as User
  participant S as Server
  participant D as MongoDB
  participant W as Worker
  U->>S: POST /tasks/:id/timer/start
  S->>D: stop any running entry for user (if user agrees), insert new entry(startedAt=now)
  S-->>U: entry + startedAt
  Note over U: UI counts from startedAt
  U->>S: POST /timer/stop (or task Done, idle timeout, max hours)
  S->>D: set endedAt, durationSec
  S->>W: enqueue rollups (task, member, project totals)
  W->>D: update spentSeconds + activity
```

### 6.4 Edge cases

| Case | Handling |
|------|----------|
| User closes laptop/forgets timer | Cron (every minute) finds entries running longer than `maxSessionHours` or with no heartbeat for `idleMinutes` + grace; stops at last heartbeat and flags `autoStopped` |
| Heartbeats | Client pings every 60 s while tab is active (`PATCH /timer/heartbeat`); realtime presence also counts |
| Overlapping manual entries | Warn, allow if `allowOverlap` |
| Editing entries | Own entries editable for 7 days; edits are audited; maintainers can edit any with a reason |
| Timezones | Store UTC; aggregate by user's timezone for daily reports |
| Task moved to Done with timer on | Auto-stop if `autoStopOnDone` |
| Removed member | Active timer stopped and entry kept |
| Offline | Timer continues server-side; no offline start (P2) |

### 6.5 Deadlines and countdowns
- Countdown component shows time to `dueDate` / milestone / sprint end, turning amber < 3 days and red when overdue.
- Notification schedule via BullMQ delayed jobs (created on due-date change, removed on completion). A nightly reconcile job catches missed jobs.

### 6.6 Privacy
Members see their own detailed entries; maintainers see per-task and per-member totals per project settings (`timeVisibility: 'self' | 'maintainers' | 'all'`). Timers measure task time, not surveillance; there is no screen capture or keystroke tracking.

## 7. Checking project progress

### 7.1 Where progress appears
| Place | Content |
|-------|---------|
| Project **Overview** | Progress ring, health status, milestone strip, blockers, this week's activity, next deadlines |
| **Milestones** | Per-milestone progress and dates |
| **Roadmap** | Item progress rolled up from tasks ([20](20-roadmap-builder-and-export.md)) |
| **Reports** tab (under Activity) | Burndown, velocity, throughput, workload, time by member/label, overdue trend |
| **Home > My Work** | My tasks and personal weekly summary |
| **AI** | "Summarize progress", "what's blocking launch?" ([05](05-ai-direction.md)) |

### 7.2 Calculations

| Metric | Formula |
|--------|---------|
| Task completion % | `doneTasks / totalTasks` (exclude `canceled`) |
| Weighted completion % | `Σ(estimateHours of done) / Σ(estimateHours of all)`; tasks without estimates use a default weight (e.g. 2 h) |
| Milestone progress | Same formulas over tasks with that `milestoneId` |
| Roadmap item progress | From linked milestone or `taskFilter`; manual override allowed for items without tasks |
| Overdue count | `dueDate < now AND status ∉ {done, canceled}` |
| Velocity | Tasks (or hours) completed per sprint/week, 4-period moving average |
| Burndown | Remaining work at end of each day in the sprint vs ideal line (needs daily snapshot job) |
| Forecast | `remainingWork / avgVelocityPerDay` → projected completion date vs `targetDate` |
| Blocked count | Tasks with unresolved `blockedBy` or status `blocked` |
| Cycle time | `completedAt - firstInProgressAt`, median |

### 7.3 Health status

```
health = 'off_track' if overdueRatio > 0.2 OR forecastDate > targetDate + 14d OR criticalBlockers > 0
health = 'at_risk'   if overdueRatio > 0.1 OR forecastDate > targetDate OR blocked > 10%
health = 'on_track'  otherwise
```

Thresholds are editable in Settings > Progress. Maintainers can set a **manual status update** (e.g. "Delayed by API rate limit issue") which is posted to the feed/activity and, if the project is public, can appear on the public page.

### 7.4 Data pipeline

```mermaid
flowchart LR
  E[Task/milestone/time events] --> OB[outbox] --> Q[BullMQ]
  Q --> W["Worker: recompute counters and progress"]
  W --> P["project.progress + milestone.progress"]
  CR[Nightly cron] --> S["Snapshot: progressSnapshots (daily) for burndown/history"]
  P --> UI["Overview / Reports / Roadmap"]
  P --> RT["Realtime: project:{id} progress:update"]
```

- Incremental counters on every task change; nightly full recompute to correct drift.
- `progressSnapshots { projectId, date, counts, remainingHours, done, velocity }` (one doc per project per day; TTL or archive after 2 years).

### 7.5 Reports and exports
- Weekly summary (auto-generated on schedule; delivered in-app, Slack, email).
- Export CSV of tasks/time entries; export progress report as PDF/PNG (reuse roadmap export pipeline in [20](20-roadmap-builder-and-export.md)).
- Shareable public progress badge/page for public projects (opt-in).

## 8. Automations and integrations (pointer)
Configured under Settings; see [04](04-automation-engine.md) and [03](03-integration-strategy.md). Recommended defaults for new projects: PR opened → In Review; PR merged → Done; deployment failed → notify owners; task overdue → notify assignee.

## 9. Danger zone

| Action | Who | Safeguards |
|--------|-----|-----------|
| Archive project | Owner | Read-only, hidden from active lists, reversible |
| Transfer to another workspace | Owner + target admin | Re-auth, member/permission mapping preview |
| Change visibility public → private | Owner | Warn about followers/bookmarks/public posts effect |
| Delete project | Owner | Type project name, 14-day soft delete window, export offer |
| Disconnect integration | Owner/maintainer | Explain what stays (history) and what stops (sync) |

## 10. API summary (project settings)

| Method | Route |
|--------|-------|
| PATCH | `/api/v1/projects/:id` (general, visibility) |
| GET/PATCH | `/api/v1/projects/:id/rules` |
| GET/POST/DELETE | `/api/v1/projects/:id/invitations` · `POST /invitations/:token/accept` |
| GET/PATCH/DELETE | `/api/v1/projects/:id/members/:userId` |
| GET/POST | `/api/v1/projects/:id/join-requests` · `POST /:reqId/approve|reject` |
| POST | `/api/v1/projects/:id/distribute` (preview + confirm) |
| POST | `/api/v1/tasks/:id/claim` · `/release` · `/assign` |
| POST | `/api/v1/tasks/:id/timer/start` · `/api/v1/timer/stop` · `/api/v1/timer/heartbeat` |
| GET | `/api/v1/projects/:id/progress` · `/reports/burndown` · `/reports/velocity` · `/reports/workload` |
