# 12 — User Flows

_Add-on. Diagrams use Mermaid; most Markdown viewers (GitHub, VS Code with an extension, Notion import) render them._

## 1. Sign-up and onboarding

```mermaid
flowchart TD
  A[Landing page] --> B{Has account?}
  B -- No --> C["Sign up: email or GitHub or Google"]
  B -- Yes --> L[Sign in] --> H
  C --> D[Verify email]
  D --> E["Profile: username, name, skills, avatar"]
  E --> F{"Invite link in session?"}
  F -- Yes --> G[Accept invite, join workspace/project] --> H[Home]
  F -- No --> W["Create workspace or skip to Explore"]
  W --> P["Create first project (template picker)"] --> I[Invite teammates] --> H
  H --> T[Guided checklist: connect GitHub, create roadmap, schedule meeting]
```

Design notes: allow skipping every step after email verification; store onboarding progress on the user so the checklist resumes; sample project template gives instant value.

## 2. Create a workspace and project

```mermaid
flowchart TD
  A[New project] --> B["Name, key, description, template"]
  B --> C{Visibility}
  C --> C1[Private]
  C --> C2[Workspace]
  C --> C3[Public]
  C1 & C2 & C3 --> D["Default rules and workflow statuses applied"]
  D --> E[Add members / send invites]
  E --> F["Project overview: empty-state prompts"]
  F --> G["Create milestones -> roadmap -> tasks"]
```

## 3. Invite a member (project)

```mermaid
sequenceDiagram
  actor M as Maintainer
  participant K as Klyro
  actor N as New person
  M->>K: Invite email + role (or create invite link)
  K->>K: Create invitation (tokenHash, expiry)
  K-->>N: Email with link
  N->>K: Open link
  alt Not signed in
    K-->>N: Sign in / sign up, then return
  end
  K->>K: Validate token, expiry, seat limit
  K-->>N: Show project preview + rules to accept
  N->>K: Accept
  K->>K: Create projectMember (transaction), activity, notify maintainer
  K-->>N: Land on project overview
```

## 4. Join a public project

```mermaid
flowchart TD
  A[Find project in Explore / profile / feed] --> B[View public page]
  B --> C{Action}
  C --> D[Follow]
  C --> E[Bookmark]
  C --> F[Request to join]
  F --> G["Write message; accept project rules"]
  G --> H[Maintainer reviews request]
  H -- Approve --> I["Member with default role: contributor"]
  H -- Reject --> J[Notify with optional note]
```

## 4b. Task lifecycle

```mermaid
stateDiagram-v2
  [*] --> Backlog
  Backlog --> Todo: planned
  Todo --> InProgress: assignee starts (timer optional)
  InProgress --> InReview: PR opened / manual
  InReview --> InProgress: changes requested
  InReview --> Done: PR merged / approved
  InProgress --> Blocked: dependency unresolved
  Blocked --> InProgress: blocker done
  Done --> [*]
  Backlog --> Canceled
  Todo --> Canceled
```

## 5. Daily work flow of a contributor

```mermaid
flowchart LR
  A[Open Home: My Work] --> B["Today: assigned tasks, due soon, mentions"]
  B --> C[Open task] --> D[Start timer]
  D --> E[Branch named KLY-12-...] --> F[Open PR]
  F -->|GitHub webhook| G[Task auto-moves to In Review]
  G --> H[PR merged] --> I[Task Done, timer stopped, milestone progress updated]
  I --> J["Standup summary (AI) includes it"]
```

## 6. Meeting flow

```mermaid
flowchart TD
  A[Schedule meeting: agenda, time, participants] --> B["Calendar invites + notifications"]
  B --> C[Join call from meeting page]
  C --> D["Live: agenda checklist, notes, screen share, chat"]
  D --> E[End meeting]
  E --> F["AI: summary, decisions, action items suggested"]
  F --> G[Host reviews suggestions]
  G --> H["Create tasks from action items"]
  H --> I["Notes and recording attached to project"]
```

## 7. Posting and following

```mermaid
flowchart TD
  A[Write post: update / question / showcase / release] --> B{Visibility}
  B --> B1[Public]
  B --> B2[Followers]
  B --> B3[Project only]
  B1 & B2 & B3 --> C["Sanitize + moderate + rate check"]
  C --> D[Published]
  D --> E["Fan-out: followers' feeds, project followers, notifications"]
  F[Other dev] --> G[Follow author or project] --> H[Sees post on Home > Feed]
  H --> I[Like / comment / bookmark]
```

## 8. Roadmap creation and export

```mermaid
flowchart TD
  A[Plan > Roadmap] --> B{Start from}
  B --> B1[Blank]
  B --> B2[Template]
  B --> B3[Import milestones/tasks]
  B1 & B2 & B3 --> C["Add items: pick type, icon, colour, dates, lane"]
  C --> D["Drag to resize/move; connect dependencies"]
  D --> E[Switch view: timeline / graph / board]
  E --> F[Export]
  F --> G["Choose: PNG, SVG, PDF, Mermaid, JSON"]
  G --> H["Options: range, theme, legend, watermark"]
  H --> I[Download / copy share link]
```

## 9. Timer flow

```mermaid
flowchart TD
  A[Open task] --> B[Start timer]
  B --> C{Another timer running?}
  C -- Yes --> D["Prompt: stop previous and start new"]
  C -- No --> E[Running: shown in header]
  D --> E
  E --> F{"Idle or max hours reached?"}
  F -- Yes --> G[Auto-stop + notify + flag entry]
  F -- No --> H[User stops / task moves to Done]
  G & H --> I["Entry saved; task.spentSeconds and project totals updated"]
```

## 10. Report / moderation (user side)

```mermaid
flowchart LR
  A[User sees bad content] --> B[Report: reason + details]
  B --> C[Confirmation, content stays unless auto-hidden by threshold]
  C --> D[Moderator decision]
  D --> E["Reporter notified: action taken or no violation"]
```

## 11. Account and access edge flows

| Situation | Behavior |
|-----------|----------|
| Invite link expired | Explain, offer "request a new invite" to inviter |
| Invite email differs from signed-in email | Allow accepting only if invite is `link` kind; otherwise ask to sign in with the invited email |
| User removed from project while viewing | Realtime kick → redirect with "access removed" message |
| Project goes from public → private | Followers/bookmarkers see "no longer available"; feed items are hidden; non-members lose access immediately |
| Workspace hits member limit | Invite creation blocked with upgrade prompt to owner/admin |
| User suspended | Sign-in shows suspension reason and appeal link; sessions revoked |
