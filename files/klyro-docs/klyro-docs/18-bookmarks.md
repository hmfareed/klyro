# 18 — Bookmarking Public Projects & Posts

_Add-on. Phase: P1._

## 1. What can be bookmarked

| Target | Rule |
|--------|------|
| Public project | Yes (`visibility: 'public'`) |
| Public post | Yes (`visibility: 'public'`) |
| Follower-only post | Yes if the user currently follows the author (bookmark is hidden if access is lost) |
| Private project / private post | Members can bookmark what they can access **inside** the app (P2), but v1 scope is public content only |
| Users | Use **follow** instead (P2: "save profile" is unnecessary) |
| Chat messages | Separate "saved messages" feature (P2) |

Bookmarks are **private to the user**. They never notify the author. Only an aggregate `bookmarkCount` may be shown (optionally hidden by the author).

## 2. Data model

```ts
// bookmarks
{
  userId, targetType: 'project' | 'post', targetId,
  collectionId: ObjectId | null,     // optional folder
  note: string,                      // personal note, max 500 chars
  createdAt
}
// unique index: { userId: 1, targetType: 1, targetId: 1 }
// list index:   { userId: 1, createdAt: -1 }
// folder index: { userId: 1, collectionId: 1, createdAt: -1 }

// bookmarkCollections
{ userId, name, description, order, createdAt }   // e.g. "To contribute", "Design inspiration"
```

Counters: `posts.counters.bookmarks` and `projects.counters.bookmarks` are incremented/decremented by the bookmark service (`$inc`) and reconciled nightly.

## 3. Flows

```mermaid
flowchart TD
  A["User views public project or post"] --> B["Click bookmark icon"]
  B --> C{Already saved?}
  C -- No --> D["Create bookmark (upsert on unique key)"]
  D --> E["Optimistic UI: filled icon + toast 'Saved' with 'Add to collection'"]
  C -- Yes --> F[Remove bookmark] --> G[Icon reset + counters decrement]
  E --> H["Optional: choose collection / add note"]
```

Bookmark list page `/bookmarks`:
- Tabs: **All · Projects · Posts**, plus collections in the sidebar.
- Search and filter (tag, type, date saved), sort by date saved.
- Bulk select → move to collection / remove.
- Each item is hydrated from the current source, so titles/updates stay fresh.

## 4. API

| Method | Route | Body / notes |
|--------|-------|--------------|
| POST | `/api/v1/bookmarks` | `{ targetType, targetId, collectionId?, note? }` idempotent |
| DELETE | `/api/v1/bookmarks/:targetType/:targetId` | Idempotent |
| GET | `/api/v1/bookmarks?type=&collectionId=&q=&cursor=` | Cursor paginated |
| PATCH | `/api/v1/bookmarks/:id` | Move collection / edit note |
| POST/PATCH/DELETE | `/api/v1/bookmark-collections` | CRUD folders |
| GET | `/api/v1/bookmarks/status?targetType=&ids=a,b,c` | Batch check to render icons in feeds efficiently |

## 5. Access, changes and cleanup

| Event | Behavior |
|-------|----------|
| Project or post becomes private/deleted/removed by moderation | Bookmark stays but list shows an "Unavailable" tombstone (title cached at save time optional) with a "Remove" button; never leak new content |
| Author account banned | Same tombstone behavior |
| Project renamed/slug changed | Bookmarks reference IDs, so they keep working |
| User deletes account | Delete all their bookmarks and decrement counters (worker) |
| Duplicate save requests | Unique index + upsert makes it idempotent |

## 6. Limits and anti-abuse

- Max 5,000 bookmarks per user (Pro higher), 50 collections.
- Rate limit: 120 bookmark actions / hour ([14](14-rules-restrictions-rate-limiting.md)).
- Counters are display-only signals; ranking uses them with low weight and caps to reduce manipulation.

## 7. UI details

- Bookmark button on: post cards, post detail, project header, project cards in Explore, search results.
- Keyboard shortcut `b` on a focused card.
- Empty state suggests exploring trending projects.
- Export bookmarks as JSON/CSV (privacy and portability).

## 8. Integration with other features

| Feature | Link |
|---------|------|
| Home feed | Feed item hydration includes `isBookmarked` via the batch status endpoint |
| Explore ranking | Bookmark count contributes to trending ([17](17-social-following-and-home-feed.md)) |
| Notifications | Optional "a project you bookmarked posted a release" (P2, opt-in) |
| AI assistant | "Summarize my bookmarked projects" uses the user's own bookmarks only ([05](05-ai-direction.md)) |
