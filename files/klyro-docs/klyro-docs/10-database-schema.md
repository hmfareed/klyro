# 10 — MongoDB Database Schema

_Add-on. Field lists are the design contract; implement each as a Mongoose schema with a matching Zod schema in `packages/types`._

Conventions:
- `_id`: ObjectId. `createdAt`, `updatedAt` on everything (Mongoose `timestamps: true`).
- Soft delete where users may need recovery: `deletedAt: Date | null`.
- Every tenant document has `workspaceId`. Public content also has `visibility`.
- Enumerations are lowercase strings.

## 1. Entity relationship overview

```mermaid
erDiagram
  USER ||--o{ WORKSPACE_MEMBER : joins
  WORKSPACE ||--o{ WORKSPACE_MEMBER : has
  WORKSPACE ||--o{ TEAM : has
  WORKSPACE ||--o{ PROJECT : owns
  PROJECT ||--o{ PROJECT_MEMBER : has
  USER ||--o{ PROJECT_MEMBER : is
  PROJECT ||--o{ MILESTONE : has
  PROJECT ||--o{ TASK : has
  MILESTONE ||--o{ TASK : groups
  TASK ||--o{ TASK : subtasks
  TASK ||--o{ COMMENT : has
  TASK ||--o{ TIME_ENTRY : tracks
  PROJECT ||--o{ ROADMAP : has
  ROADMAP ||--o{ ROADMAP_ITEM : contains
  PROJECT ||--o{ CHANNEL : has
  CHANNEL ||--o{ MESSAGE : has
  PROJECT ||--o{ MEETING : hosts
  PROJECT ||--o{ EXTERNAL_RESOURCE : links
  USER ||--o{ FOLLOW : follows
  USER ||--o{ POST : writes
  USER ||--o{ BOOKMARK : saves
  USER ||--o{ NOTIFICATION : receives
  PROJECT ||--o{ ACTIVITY_EVENT : logs
```

## 2. Identity & access

### `users`
| Field | Type | Notes |
|-------|------|-------|
| email | string | unique, lowercase, verified flag |
| emailVerifiedAt | Date? | |
| username | string | unique, lowercase, `^[a-z0-9_-]{3,30}$`, reserved list blocked |
| name, headline, bio, avatarUrl, location, website | string | profile |
| skills | string[] | for discovery and task distribution |
| links | `{type, url}[]` | github, linkedin, etc. |
| platformRole | `'user'\|'moderator'\|'admin'\|'super_admin'` | default `user` |
| status | `'active'\|'suspended'\|'banned'\|'deleted'` | |
| privacy | `{ profile: 'public'\|'members'\|'private', showEmail: bool }` | |
| counters | `{ followers, following, posts, publicProjects }` | denormalized |
| lastActiveAt | Date | |
| twoFactor | `{ enabled, secretEnc, recoveryHashes[] }` | required for staff |

Indexes: `{email:1}` unique, `{username:1}` unique, text/Atlas Search on `name, username, headline, skills`.

Auth.js adapter collections (`accounts`, `sessions`, `verificationTokens`) live alongside; do not store your business data there.

### `workspaces`
`name, slug (unique), ownerId, plan ('free'|'pro'|'team'), limits (overrides), settings {defaultProjectVisibility, aiEnabled, allowedEmailDomains[]}, counters {members, projects, storageBytes}`

### `workspaceMembers`
`workspaceId, userId, role ('owner'|'admin'|'member'|'guest'), status ('active'|'suspended'), invitedBy, joinedAt`
Indexes: `{workspaceId, userId}` unique; `{userId}`.

### `teams`
`workspaceId, name, slug, description, memberIds: ObjectId[] (small) or separate teamMembers if large, leadId`

### `invitations`
| Field | Notes |
|-------|-------|
| scope | `'workspace'` or `'project'` |
| workspaceId, projectId? | |
| email? | for targeted invites |
| role | role granted on accept |
| tokenHash | SHA-256 of the random token (never store raw) |
| kind | `'email'` or `'link'` |
| maxUses, usedCount | link invites; email invites use 1 |
| expiresAt | TTL index (delete 30 days after expiry) |
| status | `'pending'\|'accepted'\|'revoked'\|'expired'` |
| invitedBy, acceptedBy? | |

### `joinRequests` (public projects)
`projectId, userId, message, status ('pending'|'approved'|'rejected'|'withdrawn'), reviewedBy, reviewedAt`
Index: `{projectId, userId}` unique for pending.

## 3. Projects & planning

### `projects`
| Field | Notes |
|-------|-------|
| workspaceId, ownerId | |
| name, slug (unique per workspace), key ('KLY') | key used in task IDs `KLY-12` |
| description, icon, color, coverUrl, tags[] | |
| visibility | `'private'\|'workspace'\|'public'` (unlisted is a P2 option) |
| status | `'planning'\|'active'\|'paused'\|'completed'\|'archived'` |
| startDate, targetDate | |
| taskSeq | atomic counter for task numbers (`$inc`) |
| rules | see [19](19-project-settings-and-management.md#4-rules) |
| distribution | `{ mode, ... }` |
| timerSettings | `{ enabled, requireTimerToClose, idleMinutes, maxSessionHours, pomodoro:{focus,break} }` |
| progress | `{ percent, health, updatedAt, counts:{total,done,inProgress,blocked,overdue} }` |
| counters | `{ members, stars/followers, bookmarks }` |
| repoLinks | summary of connected repos |

Indexes: `{workspaceId, slug}` unique; `{visibility, updatedAt}` for Explore; `{tags:1}`; Atlas Search on name/description/tags.

### `projectMembers`
`projectId, workspaceId, userId, role ('owner'|'maintainer'|'contributor'|'viewer'), title, capacityHoursPerWeek, skills[], joinedAt, status, lastSeenAt`
Indexes: `{projectId, userId}` unique; `{userId}`.

### `milestones`
`projectId, title, description, dueDate, status ('open'|'in_progress'|'completed'|'missed'), order, progress {total, done, percent}`

### `tasks`
| Field | Notes |
|-------|-------|
| projectId, workspaceId | |
| number, key | `number` from `project.taskSeq`; `key = 'KLY-12'` |
| title, description (markdown), type ('task'\|'bug'\|'feature'\|'chore') | |
| status | project-defined workflow states, default: `backlog, todo, in_progress, in_review, done, canceled` |
| statusOrder / boardOrder | fractional index (LexoRank-style string) for drag & drop |
| priority | `'urgent'\|'high'\|'medium'\|'low'\|'none'` |
| assigneeIds | ObjectId[] (support multiple) |
| reporterId | |
| labelIds | ObjectId[] |
| milestoneId, roadmapItemId | |
| parentId | subtasks are tasks |
| blockedBy, blocks | ObjectId[] |
| startDate, dueDate | |
| estimateHours, spentSeconds | spentSeconds rolled up from `timeEntries` |
| checklist | embedded `{id, text, done}[]` |
| links | `[{provider,type,externalResourceId,url,title,state}]` denormalized for fast display |
| claimedBy, claimedAt | pool-based distribution |
| completedAt | |
| counters | `{comments, subtasks, subtasksDone, attachments}` |

Indexes: `{projectId, number}` unique; `{projectId, status, boardOrder}`; `{projectId, assigneeIds}`; `{projectId, dueDate}`; `{blockedBy:1}`; `{milestoneId}`; Atlas Search on title/description.

### `labels`
`projectId, name, color` unique `(projectId, name)`.

### `roadmaps`
`projectId, name, description, viewDefaults {mode:'timeline'|'graph'|'kanban', zoom:'week'|'month'|'quarter', showDependencies, showIcons}, lanes: [{id,name,color,order}], theme, shareToken?, shareEnabled, version`

### `roadmapItems`
| Field | Notes |
|-------|-------|
| roadmapId, projectId | |
| type | `'milestone'\|'epic'\|'feature'\|'release'\|'checkpoint'\|'note'` |
| title, description | |
| laneId | swimlane |
| start, end | end null for point-in-time types |
| status | `'planned'\|'in_progress'\|'done'\|'at_risk'\|'blocked'` |
| icon | string key from curated icon set, e.g. `rocket` |
| color | design token key, e.g. `violet` |
| dependsOn | `{itemId, type:'finish_to_start'\|...}[]` |
| milestoneId?, taskFilter? | rollup progress from tasks |
| position | `{x,y}` only for graph view |
| progress | derived |

Also `roadmapSnapshots` (`roadmapId, version, data, createdBy`) for history and shared read-only pages.

### `timeEntries`
`taskId, projectId, userId, startedAt, endedAt?, durationSec, source ('timer'|'manual'|'pomodoro'), note, billable, autoStopped: bool, editedBy?`
Indexes: `{userId, endedAt:1}` (find active with `endedAt:null`, partial unique index on `{userId}` where `endedAt: null` enforces one running timer), `{projectId, startedAt}`, `{taskId}`.

### `comments`
`entityType ('task'|'roadmapItem'|'post'|'milestone'), entityId, projectId?, authorId, body, mentions: ObjectId[], parentId?, editedAt, deletedAt, reactions summary`

### `files`
`workspaceId, projectId, folderId, name, mime, sizeBytes, storageKey, uploadedBy, scanStatus, version, linkedTo[]`

## 4. Collaboration

### `channels`
`workspaceId, projectId?, type ('workspace'|'project'|'team'|'group'|'dm'), name, memberIds (for group/dm), participantsKey (sorted ids, unique for dm), isPrivate, topic, lastMessageAt, lastMessage preview, createdBy, maxMembers`

### `channelMembers`
`channelId, userId, role ('owner'|'admin'|'member'), lastReadMessageId, lastReadAt, mutedUntil, notifyLevel ('all'|'mentions'|'none')`

### `messages`
`channelId, authorId, body, attachments[], mentions[], replyToId, threadRootId, reactions [{emoji, userIds[]}] (cap), editedAt, deletedAt, links (unfurls: task/PR cards), clientId (idempotency)`
Indexes: `{channelId, _id:-1}` (ObjectId sorts by time), `{threadRootId, _id}`, unique `{channelId, clientId}`.

### `meetings`
`workspaceId, projectId, title, agenda[{id,text,done,order}], scheduledStart, scheduledEnd, timezone, hostId, participants[{userId, role, status}], guestLinks, roomName, status ('scheduled'|'live'|'ended'|'canceled'), startedAt, endedAt, recording {status,fileId}, transcriptId, notes (markdown), decisions[], actionItems[{id,text,assigneeId,dueDate,taskId?}], recurrence?`

## 5. Social

### `posts`
`authorId, workspaceId?, projectId?, type ('update'|'question'|'showcase'|'release'|'article'), body (markdown, sanitized), media[], tags[], visibility ('public'|'followers'|'project'), counters {likes, comments, bookmarks, views}, score, deletedAt, moderation {status:'ok'|'flagged'|'removed'}`
Indexes: `{authorId, _id:-1}`, `{projectId, _id:-1}`, `{visibility, _id:-1}`, `{tags, _id:-1}`.

### `follows`
`followerId, targetType ('user'|'project'|'tag'), targetId (ObjectId) or targetKey (string for tag), createdAt`
Indexes: unique `{followerId, targetType, targetId}`; `{targetType, targetId, createdAt:-1}` for follower lists.

### `bookmarks`
`userId, targetType ('project'|'post'), targetId, collectionId?, note, createdAt`
Indexes: unique `{userId, targetType, targetId}`; `{userId, createdAt:-1}`; `{userId, collectionId, createdAt:-1}`.

### `bookmarkCollections`
`userId, name, description, isPrivate (always private in v1), order`

### `reactions`
`userId, targetType, targetId, kind ('like'|...)` unique per user/target.

### `feedItems` (optional, fan-out-on-write for hot users; see [17](17-social-following-and-home-feed.md))
`userId, sourceType, sourceId, actorId, score, createdAt` TTL 30 days.

## 6. Platform

### `notifications`
`userId, type, actorId, entityType, entityId, projectId?, workspaceId?, title, body, url, readAt, seenAt, channels sent {inApp,email,slack,push}, groupKey (collapse), createdAt` (TTL 90 days for read ones)
Index `{userId, readAt:1, _id:-1}`.

### `activityEvents`
`workspaceId, projectId, actor {type:'user'|'system'|'integration'|'automation', id}, verb (e.g. 'task.status_changed'), entityType, entityId, before/after (small diff), meta, source ('klyro'|'github'|'vercel'|...), createdAt`
Index `{projectId, _id:-1}`, `{entityType, entityId, _id:-1}`. Append-only.

### `integrationConnections`
`workspaceId, projectId?, provider, installationId, accountLabel, scopes, credentialsEnc, status ('active'|'revoked'|'error'), lastSyncedAt, lastError, createdBy`

### `externalResources` — see [03](03-integration-strategy.md)

### `webhookDeliveries`
`provider, deliveryId (unique with provider), rawBody, status, attempts, error, receivedAt` TTL 14 days.

### `automationRules`, `automationRuns` — see [04](04-automation-engine.md)

### `outbox`
`type, payload, status ('pending'|'processing'|'done'|'failed'), attempts, availableAt, createdAt`; index `{status, availableAt}`.

### `reports` (moderation)
`reporterId, targetType ('user'|'post'|'project'|'message'|'comment'), targetId, reason, details, status ('open'|'in_review'|'actioned'|'dismissed'), assignedTo, resolution, createdAt`

### `moderationActions`
`moderatorId, targetType, targetId, action ('warn'|'hide'|'remove'|'suspend'|'ban'|'restore'), reason, expiresAt?, reportId?, appeal {status, message, reviewedBy}`

### `auditLogs` (append-only; see [13](13-admin-panel-and-flow.md))
`actorId, actorRole, action, targetType, targetId, ip, userAgent, before, after, reason, createdAt`

### `featureFlags`, `rateLimitOverrides`, `announcements`, `apiKeys`
Small config collections managed from the admin panel.

## 7. Sizing and index rules of thumb

- Keep every hot query on an index; run `explain('executionStats')` in code review for new queries.
- Avoid unbounded arrays in a document (`memberIds` on a huge channel, `reactions.userIds` on a viral post). Cap them or move to a collection.
- Use cursor pagination on `_id` (time-ordered) instead of `skip`.
- Add TTL indexes for ephemeral collections (`webhookDeliveries`, read `notifications`, expired `invitations`, `feedItems`, `automationRuns`).
- Sync indexes via a script in CI (`db:indexes`), never rely on `autoIndex` in production.
