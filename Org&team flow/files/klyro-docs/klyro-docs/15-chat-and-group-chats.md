# 15 — Chat & Group Chats

_Add-on. Chat is in the PDF MVP ("Workspace/project/team communication with contextual links"). Phase: P0._

## 1. Channel types

| Type | Scope | Membership | Created by |
|------|-------|-----------|-----------|
| `workspace` | One per workspace (`#general`) and optional extra public channels | All workspace members (joinable) | System / admins |
| `project` | Each project gets `#general` automatically, plus custom channels | Project members (private channels: invited subset) | Project maintainers |
| `team` | Linked to a team | Team members | Auto |
| `group` | Ad-hoc group chat between people | Invited members (2–plan max) | Any member |
| `dm` | One-to-one | The two users | Any member (respecting privacy settings) |

Group chats can also be **cross-workspace** for users who follow/know each other (P2); in v1 restrict groups and DMs to people who share a workspace or project, or who have accepted a message request.

## 2. Architecture

```mermaid
flowchart LR
  C1[Client A] <-- WebSocket --> RT1[Realtime node 1]
  C2[Client B] <-- WebSocket --> RT2[Realtime node 2]
  RT1 <--> RD[(Redis: pub/sub + adapter)]
  RT2 <--> RD
  RT1 --> DB[(MongoDB)]
  RT2 --> DB
  W[Workers: push, email digests, unfurls] --> RD
  API[Next.js API] --> RD
```

- Socket.IO server with `@socket.io/redis-adapter`; sticky sessions at the load balancer or WebSocket-only transport.
- **Persistence first, then broadcast.** The realtime service writes the message to MongoDB, then emits to `channel:{id}`. Clients can also send via REST (`POST /api/v1/channels/:id/messages`) as a fallback; both paths go through the same service function.
- Optimistic UI: client generates `clientId`; server dedupes with the unique `(channelId, clientId)` index and echoes the saved message with the same `clientId`.

## 3. Message send sequence

```mermaid
sequenceDiagram
  participant A as Client A
  participant R as Realtime
  participant D as MongoDB
  participant Q as Redis
  participant B as Client B
  A->>R: message:send {channelId, body, clientId}
  R->>R: auth check (channel member?), rate limit, size check, sanitize
  R->>D: insert message
  R-->>A: message:ack {clientId, id, createdAt}
  R->>Q: publish channel:{id}
  Q-->>R: fan-out to room
  R-->>B: message:new
  R->>Q: enqueue mention notifications, unfurl links, unread counters
```

## 4. Events

| Direction | Event | Payload |
|-----------|-------|---------|
| C→S | `channel:join` | `{channelId}` (server verifies membership) |
| C→S | `message:send` | `{channelId, body, attachments?, replyToId?, clientId}` |
| C→S | `message:edit` / `message:delete` | `{messageId, body?}` |
| C→S | `reaction:toggle` | `{messageId, emoji}` |
| C→S | `typing` | `{channelId}` (throttled, 1 per 3 s) |
| C→S | `read` | `{channelId, lastReadMessageId}` |
| S→C | `message:new` / `message:updated` / `message:deleted` | message |
| S→C | `typing` | `{channelId, userId}` |
| S→C | `presence` | `{userId, status}` |
| S→C | `unread:update` | `{channelId, count, mentionCount}` |
| S→C | `error` | `{code, retryAfterMs?}` |

## 5. Features

| Feature | Design |
|---------|--------|
| History | Cursor pagination by `_id` descending; load 50 at a time; jump to unread |
| Threads | `threadRootId` on replies; root shows reply count and participants; thread panel |
| Mentions | `@username`, `@here`, `@channel`, `@team`; parsed server-side into `mentions[]`; triggers notification with rate cap on `@channel` |
| Contextual links | `KLY-12` or task/PR/meeting URLs in a message unfurl to cards (worker resolves via permission-aware lookup so cards never leak private data) |
| Reactions | Stored as `{emoji, userIds[]}` with a cap (e.g. 50 unique users displayed; count beyond) |
| Attachments | Presigned upload to R2; message stores file reference; scan before download links become active |
| Edit / delete | Edit window optional; deleted shows "message deleted"; moderators can remove; keep tombstone for thread integrity |
| Search | Atlas Search over messages scoped to channels the user is in |
| Presence | Redis key `presence:{userId}` with heartbeat TTL 45 s; multi-device aware |
| Unread counts | Redis hash per user `unread:{userId}` → `{channelId: count}`; source of truth is `channelMembers.lastReadMessageId`; recomputed on connect |
| Notifications | Per-channel `notifyLevel` (all / mentions / none), mute until, quiet hours; email digest for offline mentions |
| Formatting | Markdown subset, code blocks with syntax highlighting; sanitize server-side |
| Pins / saved messages | P2 |
| Link to bookmarks | Bookmarks are for public projects/posts; "saved messages" is a separate P2 feature |

## 6. Group chat specifics

### Create
1. User clicks **New group**, selects 2+ people (search across shared workspaces/projects), optional name and icon.
2. Server validates: creator's plan `groupChatMembers` limit, each invitee's privacy setting (`allowGroupInvites: everyone | shared_workspace | nobody`), block lists.
3. Channel `type: 'group'` is created; creator is `owner`; invitees receive a notification and see the group immediately (or as an "invitation" if their setting requires acceptance).

### Roles
| Action | Owner | Admin | Member |
|--------|:---:|:---:|:---:|
| Rename, change icon | ✅ | ✅ | ❌ (setting) |
| Add members | ✅ | ✅ | ✅ if `membersCanInvite` |
| Remove members | ✅ | ✅ (not owner) | ❌ |
| Promote/demote admins | ✅ | ❌ | ❌ |
| Delete group | ✅ | ❌ | ❌ |
| Leave | ✅ (transfer ownership first) | ✅ | ✅ |

### Rules
- Max members from plan; max 20 groups created per user per day (abuse).
- New members see history from the join time by default; owner may enable "share history" (stored as `historyVisibleFrom`).
- Users can mute, leave or report the group. Reports include the last N messages around the flagged message.
- DMs/groups cannot be started with users who blocked you; blocked users cannot see your presence.
- Message requests: for people who only share a public follow relationship, first DM goes to a **requests** folder until accepted.

## 7. Moderation and safety

- Rate limits per user per channel ([14](14-rules-restrictions-rate-limiting.md)).
- Link and file scanning; block known-malicious domains.
- Workspace admins can view/export **workspace and project channels** per workspace policy (be transparent in the UI); **DMs and groups are not admin-readable** unless legal process requires it (document this in your privacy policy).
- Moderator access to reported messages only, with audit logging.

## 8. Scaling notes

- Start with one realtime node; add nodes behind a load balancer when connections > a few thousand each.
- Keep message docs small; move large content to files.
- Consider a separate `messages` MongoDB collection sharded by `channelId` only if volume demands it (unlikely early).
- Retention job deletes messages beyond plan retention (batch deletes, off-peak).
- Use the same socket connection for board/task live updates (`project:{id}` rooms) to avoid multiple connections per tab.

## 9. Alternative: managed realtime

If you want to skip operating Socket.IO, managed services (Ably, Pusher, Supabase Realtime, Liveblocks) fit the same design: keep the message write in your API, then publish to the provider. You trade cost and vendor lock-in for less infrastructure.
