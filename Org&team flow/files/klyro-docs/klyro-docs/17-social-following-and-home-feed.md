# 17 — Following Developers, Posts & Home Feed Architecture

_Add-on. Phase: P1. This layer turns Klyro from a private workspace into a place developers discover projects and each other._

## 1. Concepts

| Concept | Description |
|---------|-------------|
| Profile | Public developer page: bio, skills, links, public projects, posts, contribution highlights |
| Follow | One-way subscription to a **user**, a **public project**, or a **tag** (e.g. `nextjs`) |
| Post | Public/followers/project-scoped content: update, question, showcase, release note, article |
| Feed | Ranked, paginated stream of posts and project events from what you follow |
| Explore | Discovery: trending projects, new projects looking for contributors, suggested devs |

Keep it developer-flavored, not a generic social network: project updates and releases are first-class feed items, and progress from public roadmaps can auto-generate "milestone reached" cards (opt-in).

## 2. Profiles and privacy

- `/u/[username]` (SSR + ISR, indexable if profile is public).
- Privacy: `profile: public | members | private`; `showEmail`; `allowFollowers: everyone | approval` (approval mode uses follow requests; P2).
- Blocking: blocked users cannot follow, message, mention, or see your posts; mute hides their content from you without notifying them.
- Contribution highlights are drawn from **public** projects only, via activity events tagged `public: true`.

## 3. Following

```mermaid
flowchart LR
  U[User] -- follows --> D[Developer]
  U -- follows --> P[Public project]
  U -- follows --> T["Tag: react, rust, ai"]
  D -- writes --> POST[Posts]
  P -- emits --> EV["Project events: release, milestone completed, roadmap published, looking for contributors"]
  T -- labels --> POST
  POST --> F[(Feed)]
  EV --> F
```

### Data and rules (`follows`, see [10](10-database-schema.md))
- Unique `(followerId, targetType, targetId)` makes follow idempotent.
- Counters `followers`/`following` are updated by the follow service and repaired nightly.
- Limits: 5,000 following per user (P2 configurable), follow rate limits per [14](14-rules-restrictions-rate-limiting.md).
- Following a project ≠ being a member. Followers see public updates only.
- Notifications: "X started following you" batched and rate-capped to avoid spam.

### API
`POST /api/v1/follows { targetType, targetId }` · `DELETE /api/v1/follows/:targetType/:targetId` · `GET /api/v1/users/:id/followers|following?cursor=`

## 4. Posts

| Field | Rule |
|-------|------|
| Types | `update`, `question`, `showcase`, `release`, `article` (long-form is P2) |
| Body | Markdown subset, sanitized on write **and** on render; max 5,000 chars for updates |
| Media | Up to 4 images (or 1 video ≤ 60 s in P2), stored in R2/Cloudinary, size caps by plan |
| Links | Rich unfurl for GitHub repo/PR, Vercel preview, Klyro project/roadmap |
| Visibility | `public`, `followers`, `project` (members only, shows on project page not in public feed) |
| Attribution | Optional `projectId` so posts appear on the project's page and reach project followers |
| Interactions | Like, comment (threaded one level), bookmark ([18](18-bookmarks.md)), share link, report |
| Edit / delete | Edit within 30 min or with "edited" mark; delete soft; cascades hide comments |
| Moderation | Rate limits, spam score, report flow ([13](13-admin-panel-and-flow.md)) |

## 5. Home feed architecture

### 5.1 Two tabs
- **Following**: chronological (default) or "Top" ranking of items from sources you follow.
- **For you**: ranked mix of following + discovery (P2; start with Following only).

### 5.2 Feed sources (item types)

| Type | Source | Example card |
|------|--------|--------------|
| `post` | Followed developers, followed projects | Update from @sara |
| `project_release` | Followed public projects | "v1.2 released" with release notes |
| `project_milestone` | Followed public projects with public roadmap | "Milestone: Beta launch completed" |
| `project_recruiting` | Followed tags / recommended | "Open roles: 2 frontend contributors" |
| `follow_suggestion` | Recommender | People you may know (inserted sparingly) |

### 5.3 Fan-out strategy

The core decision: **fan-out on write** (push into each follower's feed at post time) vs **fan-out on read** (query sources at read time).

| Strategy | Pros | Cons |
|----------|------|------|
| Fan-out on read (pull) | Simple, no write amplification, always fresh, easy privacy changes | Read cost grows with number of followed sources |
| Fan-out on write (push) | Very fast reads | Heavy writes for accounts with many followers, complicated deletion/privacy handling |
| **Hybrid (recommended)** | Pull for most, push only for "hot" cases | More moving parts |

**Recommended rollout:**
1. **MVP: pure fan-out on read.** Query `posts` and `projectEvents` where `authorId ∈ followedUsers` or `projectId ∈ followedProjects` or `tags ∈ followedTags`, sorted by `_id` desc, cursor-paginated. With reasonable follow limits and indexes this holds up well into the tens of thousands of users.
2. **Cache** the merged first page per user in Redis for 30–60 s.
3. **When needed: hybrid.** For users following many sources, precompute `feedItems` in a worker (fan-out on write) for *small* authors (< N followers) and keep pulling from *large* authors (celebrity problem) at read time, merging both.

```mermaid
flowchart TD
  R[GET /api/v1/feed?cursor=] --> A{Redis cache for page 1?}
  A -- hit --> OUT[Return]
  A -- miss --> B["Load followed sets: users, projects, tags (cached)"]
  B --> C["Query posts + project events by source, limit 50 each, time window"]
  C --> D["Merge feedItems (if hybrid)"]
  D --> E["Filter: visibility, blocks, mutes, deleted, moderation"]
  E --> F["Rank (Top) or sort by time (Following)"]
  F --> G["Hydrate: authors, counters, my reactions/bookmarks"]
  G --> H[Cache page 1 + return with next cursor]
```

### 5.4 Query and index design

```ts
// Following feed (pull)
Post.find({
  deletedAt: null,
  'moderation.status': { $ne: 'removed' },
  $or: [
    { authorId: { $in: followedUserIds }, visibility: { $in: ['public', 'followers'] } },
    { projectId: { $in: followedProjectIds }, visibility: 'public' },
    { tags: { $in: followedTags }, visibility: 'public' },
  ],
  _id: { $lt: cursor },                       // cursor pagination on ObjectId
}).sort({ _id: -1 }).limit(30);
```

- Indexes: `{authorId:1, _id:-1}`, `{projectId:1, _id:-1}`, `{tags:1, _id:-1}` (multikey), `{visibility:1, _id:-1}`.
- Cap `$in` list size (e.g. 1,000 ids). Beyond that, switch that user to precomputed `feedItems`.
- Never use `skip`. Return `nextCursor = last._id`.
- Exclude blocked/muted authors after the query (or add `$nin` when lists are small).

### 5.5 Ranking ("Top" and "For you")

Simple, explainable score computed at read time (or cached in `posts.score` by a worker):

```
score = (1 + likes*1 + comments*2 + bookmarks*3 + reposts*2)
        * affinity(viewer, author)         // 1.0 baseline; up to 2.0 for frequent interactions
        * typeBoost(post.type)             // release/showcase 1.2, update 1.0
        / (ageHours + 2) ^ 1.5             // time decay
        * (isSpamSuspect ? 0.1 : 1)
```

- Diversity rule: no more than 2 consecutive items from the same author/project.
- Show "Following" chronologically by default so people trust it; ranking is opt-in ("Top") until you have data.
- Do not personalize with invasive tracking; use explicit signals (follows, likes, bookmarks, tags).

### 5.6 Discovery and recommendations (Explore)

| Module | Method |
|--------|--------|
| Trending projects | Score by followers gained + bookmarks + activity in last 7 days (worker, hourly) |
| New projects seeking contributors | `visibility: public` and `recruiting: true`, filtered by user skills |
| Suggested developers | Shared tags/skills, mutual follows, contributors of projects you follow |
| Search | Atlas Search over users, projects, posts; filters by tag, language, status |
| Tags/topics | Curated + user tags; admin can merge/ban tags |

### 5.7 Realtime and notifications

- New-post indicator: the feed page subscribes to `user:{id}` socket room; worker emits `feed:new_items {count}` when new items for that user exist (throttled). Show "12 new posts" pill instead of auto-inserting.
- Notifications for: new follower, comment on your post, reply, mention, like (batched), project you follow published a release.
- Email digest: weekly "top updates from people and projects you follow" (opt-in).

### 5.8 Feed system components

```mermaid
flowchart LR
  subgraph Write
    P[Post service] --> DB[(MongoDB posts)]
    P --> OB[(outbox)]
  end
  OB --> Q[BullMQ]
  Q --> W1["Worker: counters, score"]
  Q --> W2["Worker: notifications"]
  Q --> W3["Worker: feedItems fan-out (hybrid)"]
  Q --> W4["Worker: search index / moderation scan"]
  subgraph Read
    API["GET /feed"] --> RC[(Redis cache)]
    API --> DB
    API --> FI[(feedItems)]
  end
```

### 5.9 Edge cases

| Case | Handling |
|------|----------|
| Author deletes post | Soft delete; feed query filters; feedItems cleaned by worker; cached pages expire in ≤ 60 s |
| Project becomes private | Public posts stay with author but lose project attribution; project events hidden |
| User blocks/mutes | Filter at read; remove from suggestions |
| Unfollow | Stops appearing; feedItems for that source pruned lazily |
| Viral post | Counters updated by worker with batching; avoid hot-doc contention by using `$inc` and periodic rollups from a Redis counter |
| New user with empty feed | Onboarding: suggest 5 developers, 5 projects, 5 tags; show trending as fallback |
| Spam waves | New-account limits, shadow visibility (author sees post, others don't) until review, rate limits |

## 6. Public project pages (`/p/[slug]` under a workspace or global `/projects/[workspace]/[slug]`)

Sections: header (icon, name, tags, status, follow/bookmark/join buttons), overview & README, public roadmap (read-only timeline with export), milestones progress, recent updates/posts, contributors, "looking for" roles, links to public repo/deployment. SEO: SSR with `generateMetadata`, OpenGraph image generated from project name/icon (`next/og`), sitemap for public projects.

Owner controls: what is public (`publicRoadmap`, `publicTasks`, `publicMembers`, `publicActivity`), recruiting toggle and roles, README source (markdown or from GitHub).

## 7. Phased delivery

| Step | Scope |
|------|-------|
| 1 | Profiles, follow users/projects, posts (text + images), Following feed (pull), likes, comments |
| 2 | Public project pages, Explore, tags, bookmarks ([18](18-bookmarks.md)), notifications |
| 3 | Ranking ("Top"), suggestions, email digest, hybrid fan-out if metrics require it |
| 4 | Recruiting flows, community events (public video sessions), reputation/contribution badges |
