# 14 — Rules, Restrictions & Rate Limiting

_Add-on. All numbers are **starting values** to be tuned from real traffic; keep them in config, not code._

## 1. Layers of rules

| Layer | Who sets it | Examples |
|-------|-------------|----------|
| Platform rules | Klyro | Terms of Service, community guidelines, prohibited content |
| Plan limits | Klyro (per plan) | Members, projects, storage, AI tokens |
| Rate limits | Klyro (per endpoint) | Requests per minute, messages per minute |
| Workspace rules | Workspace owner/admin | Who can create projects, allowed email domains |
| Project rules | Project owner/maintainer | Task closing requirements, WIP limits ([19](19-project-settings-and-management.md#4-rules)) |

## 2. Platform content rules (summary to include in guidelines)

- No harassment, hate, threats or doxxing.
- No malware, phishing, credential harvesting, or exploit distribution.
- No spam, engagement farming, mass unsolicited invites/follows/messages.
- No illegal content; no sexual content involving minors (immediate ban + legal reporting as required).
- Respect licenses: no posting others' private code or secrets; report leaked credentials (Klyro may auto-redact detected secrets).
- Impersonation of people, companies, or Klyro staff is prohibited.
- Public projects and posts must be appropriate for a professional audience.

## 3. Account restrictions

| Restriction | Rule |
|-------------|------|
| Username | 3–30 chars, `a-z 0-9 _ -`, not in reserved list (`admin`, `support`, `klyro`, `api`, `www`, `help`, brand names), no confusable lookalikes |
| Email | Verified before public actions; block disposable-email domains (admin-editable list) |
| New-account limits (first 72 h or until email verified) | 5 public posts/day, 10 follows/hour, no external links in first 3 posts, 3 invites/day, no public project creation until verified |
| Profile content | Length caps; image size caps; no external tracking pixels |
| Linked accounts | One GitHub account can be linked to only one Klyro user |
| Deleted usernames | Reserved for 90 days to prevent impersonation |

## 4. Plan limits (example: Free / Pro / Team)

| Limit | Free | Pro | Team |
|-------|-----:|----:|-----:|
| Workspaces owned per user | 3 | 10 | 25 |
| Members per workspace | 5 | 25 | 200 |
| Active projects per workspace | 3 | 25 | Unlimited* |
| Private projects | 2 | Unlimited* | Unlimited* |
| Tasks per project | 500 | 10,000 | 100,000 |
| Storage per workspace | 1 GB | 50 GB | 500 GB |
| Max upload size | 10 MB | 100 MB | 500 MB |
| Roadmaps per project | 1 | 5 | 20 |
| Roadmap PDF export / watermark | PNG/SVG, watermark | All formats, no watermark | All formats, no watermark |
| Video call length | 40 min | 4 h | 8 h |
| Video participants | 8 | 25 | 100 |
| Recording & transcripts | ❌ | ✅ | ✅ |
| AI requests / user / day | 20 | 200 | 500 |
| Automations per project | 5 | 50 | 200 |
| Group chat members | 25 | 100 | 500 |
| Message history | 90 days | 1 year | Unlimited |

\* "Unlimited" still has abuse guardrails (soft caps and manual review).

Enforce limits in the **service layer** (e.g. `assertWithinLimit(ctx, 'members')`), read from `workspace.limits` merged with plan defaults and admin overrides, and return a structured error: `{ code: 'LIMIT_REACHED', limit: 'members', current: 5, max: 5, upgradeUrl }`.

## 5. Rate limiting design

### 5.1 Goals
Protect against brute force, scraping, spam and accidental loops; keep costs predictable (AI, email, video tokens); degrade gracefully with clear responses.

### 5.2 Algorithm

**Sliding window** (accurate, simple) for most endpoints; **token bucket** for bursty-but-bounded actions (chat messages). Store counters in Redis. Fall back to "fail open with logging" for low-risk endpoints if Redis is down, and "fail closed" for auth/AI/invites.

```ts
// packages/core/src/ratelimit.ts
import { redis } from './redis';

export async function slidingWindow(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const member = `${now}-${crypto.randomUUID()}`;
  const res = await redis.multi()
    .zremrangebyscore(key, 0, now - windowMs)
    .zadd(key, now, member)
    .zcard(key)
    .pexpire(key, windowMs)
    .exec();
  const count = Number(res![2][1]);
  return {
    allowed: count <= limit,
    limit,
    remaining: Math.max(0, limit - count),
    resetMs: windowMs,
  };
}

export function withRateLimit(policyName: keyof typeof POLICIES, handler: Handler): Handler {
  return async (req, ctx) => {
    const p = POLICIES[policyName];
    const id = ctx.userId ?? getClientIp(req);        // user first, IP for anonymous
    const r = await slidingWindow(`rl:${policyName}:${id}`, p.limit, p.windowMs);
    if (!r.allowed) {
      return Response.json({ error: 'RATE_LIMITED' }, {
        status: 429,
        headers: {
          'Retry-After': String(Math.ceil(r.resetMs / 1000)),
          'X-RateLimit-Limit': String(r.limit),
          'X-RateLimit-Remaining': '0',
        },
      });
    }
    return handler(req, ctx);
  };
}
```

Notes:
- ioredis is not available in the Edge runtime. Do checks inside Node route handlers, or use an HTTP-based Redis client (e.g. Upstash) if you want to rate-limit in `middleware.ts`.
- Because rejected requests are still added to the sorted set, persistent hammering keeps you blocked (a mild penalty). Remove the `zadd` for rejected calls if you prefer strict windows.
- Behind proxies/CDNs, read the client IP from the trusted header only (e.g. `x-forwarded-for` from your platform), never trust arbitrary client-supplied values.

### 5.3 Policies (starting values)

| Policy | Key | Limit | Window | On exceed |
|--------|-----|------:|--------|-----------|
| `auth.login` | IP + email | 5 | 15 min | 429 + progressive delay, CAPTCHA after 3 failures |
| `auth.signup` | IP | 5 | 1 hour | 429 |
| `auth.passwordReset` | IP + email | 3 | 1 hour | 429 (same response whether email exists) |
| `auth.verifyEmail.resend` | user | 3 | 1 hour | 429 |
| `api.read` | user | 300 | 1 min | 429 |
| `api.write` | user | 120 | 1 min | 429 |
| `api.anonymous` | IP | 60 | 1 min | 429 |
| `search` | user/IP | 30 | 1 min | 429 |
| `invite.send` | user | 20 | 1 day (new users: 3) | 429 |
| `invite.accept` | IP | 20 | 1 hour | 429 |
| `chat.message` | user + channel | token bucket: 10 burst, refill 1/s | | Drop with `slow_down` event |
| `chat.dm.new` | user | 10 new conversations | 1 day | 429 |
| `post.create` | user | 10 | 1 day (new users: 5) | 429 |
| `comment.create` | user | 30 | 10 min | 429 |
| `follow` | user | 60 (new: 10) | 1 hour | 429 |
| `bookmark` | user | 120 | 1 hour | 429 |
| `report.create` | user | 10 | 1 day | 429 |
| `upload.presign` | user | 30 | 10 min | 429 |
| `roadmap.export` | user | 20 | 10 min | 429 (server-side PDF renders are heavy) |
| `livekit.token` | user | 30 | 10 min | 429 |
| `ai.request` | user | per plan/day + burst 5/min | | 429 with quota info |
| `webhook.inbound` | provider IP + connection | 600 | 1 min | 429 (never drop signed deliveries silently; queue them) |
| `admin.*` | staff | 120 | 1 min | 429 |

### 5.4 Layering

1. **Edge/CDN/WAF** (Cloudflare or Vercel Firewall): coarse IP limits, bot protection, blocklists.
2. **Application** (above): identity-aware limits.
3. **Resource quotas**: daily/monthly counters (AI tokens, storage, invites).
4. **Realtime**: per-socket message-rate limit and max payload size; disconnect after repeated violations.
5. **Workers**: concurrency limits per queue and per integration (provider APIs have their own rate limits; respect `Retry-After` and use BullMQ's limiter).

### 5.5 Client behavior

- Return `429` with `Retry-After`; the UI shows a friendly toast with a countdown instead of an error.
- Use exponential backoff with jitter for automatic retries.
- Never rate-limit by only user-agent or a client-provided header.

### 5.6 Overrides and monitoring

- `rateLimitOverrides` collection: `{ subjectType: 'user'|'workspace'|'ip', subjectId, policy, limit, expiresAt, reason, setBy }`, cached in Redis.
- Log every 429 with policy, subject and route; alert on spikes; expose top offenders in the admin panel ([13](13-admin-panel-and-flow.md)).

## 6. Anti-abuse extras

| Threat | Countermeasure |
|--------|----------------|
| Signup spam | Email verification, CAPTCHA (Turnstile/hCaptcha) on signup after suspicious signals, disposable email block |
| Follow/like farming | Per-user caps, shadow-ban score in feed ranking, detect reciprocal rings |
| Link spam in posts/chat | New-account link restrictions, domain blocklist, URL safety check |
| Invite abuse | Invite caps, require verified email, single-use email invites, link invites with max uses and expiry |
| Scraping public projects | Rate limit anonymous, `robots.txt`, cache public pages (ISR/CDN), no bulk-list endpoints without auth |
| Upload abuse | MIME sniffing, size caps, extension allowlist, async malware scan, quarantine until clean |
| Prompt abuse (AI) | Quotas, content filters, no automatic tool execution from untrusted text |
| Webhook forgery | Signature verification, delivery dedupe, replay window checks |

## 7. Restriction UX rules

- Always tell the user **what** limit they hit and **when** it resets.
- Distinguish: rate limit (wait), plan limit (upgrade), permission (ask an admin), and moderation restriction (see suspension notice).
- Provide a consistent error shape:

```json
{ "error": { "code": "RATE_LIMITED | LIMIT_REACHED | FORBIDDEN | SUSPENDED", "message": "...", "retryAfterSec": 42, "limit": {"name":"members","max":5} } }
```
