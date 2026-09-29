/**
 * Rate Limiting Implementation according to Doc 14 (Rules, Restrictions & Rate Limiting).
 * Uses an in-memory sliding window algorithm with graceful fallback.
 */

export interface RateLimitPolicy {
  limit: number;
  windowMs: number;
}

export const RATE_LIMIT_POLICIES: Record<string, RateLimitPolicy> = {
  'auth.login': { limit: 10, windowMs: 15 * 60 * 1000 }, // 10 attempts per 15 min
  'auth.signup': { limit: 10, windowMs: 60 * 60 * 1000 }, // 10 signups per 1 hour
  'auth.passwordReset': { limit: 5, windowMs: 60 * 60 * 1000 }, // 5 resets per 1 hour
  'auth.checkUsername': { limit: 60, windowMs: 60 * 1000 }, // 60 checks per minute
  'auth.emailVerify': { limit: 10, windowMs: 15 * 60 * 1000 },
  'api.read': { limit: 300, windowMs: 60 * 1000 },
  'api.write': { limit: 120, windowMs: 60 * 1000 },
  // §49 — join links are unauthenticated, so preview/join/request are
  // throttled tightly by IP as well as by user.
  teamJoinLink: { limit: 20, windowMs: 60 * 1000 },
  'teamJoinLink.preview': { limit: 60, windowMs: 60 * 1000 },
  'teamJoinLink.join': { limit: 10, windowMs: 60 * 1000 },
  'teamJoinLink.request': { limit: 5, windowMs: 60 * 60 * 1000 },
  // ── Public REST API (API key auth) ──────────────────────────────────────────
  // Separate policy from session auth so org key limits don't interfere with
  // user session limits. Limits are per key-id, not per org.
  'publicApi.read':   { limit: 500, windowMs: 60 * 1000 }, // 500 reads/min per key
  'publicApi.write':  { limit: 200, windowMs: 60 * 1000 }, // 200 writes/min per key
  // API key management (creating/revoking keys) — write path, strict limit
  'apiKey.manage':    { limit: 20, windowMs: 60 * 1000 },
  // ── AI Suite (§12, 05-ai-direction) ─────────────────────────────────────────
  'ai.generate':      { limit: 30, windowMs: 60 * 1000 }, // 30 AI generations/min per user
  'ai.chat':          { limit: 40, windowMs: 60 * 1000 }, // 40 AI chat calls/min per user
};

/** Fails loudly instead of silently defaulting an unknown policy. */
export function resolveRateLimitPolicy(policyName: string): RateLimitPolicy {
  const policy = RATE_LIMIT_POLICIES[policyName];
  if (!policy) {
    // Previously this fell through to 100/min, which let a typo'd policy
    // name bypass the intended limit entirely.
    console.error(
      `[ratelimit] unknown policy "${policyName}" — falling back to the strictest default (10/min).`
    );
    return { limit: 10, windowMs: 60 * 1000 };
  }
  return policy;
}

const globalRateLimitStore = globalThis as unknown as {
  __klyro_sliding_windows?: Map<string, number[]>;
};
if (!globalRateLimitStore.__klyro_sliding_windows) {
  globalRateLimitStore.__klyro_sliding_windows = new Map<string, number[]>();
}
const memorySlidingWindows = globalRateLimitStore.__klyro_sliding_windows;

export async function checkRateLimit(
  key: string,
  policyName: string
): Promise<{ allowed: boolean; limit: number; remaining: number; resetMs: number }> {
  const policy = resolveRateLimitPolicy(policyName);
  const now = Date.now();
  const windowStart = now - policy.windowMs;

  const timestamps = memorySlidingWindows.get(key) || [];
  // Filter out timestamps outside current sliding window
  const validTimestamps = timestamps.filter((ts) => ts > windowStart);

  if (validTimestamps.length >= policy.limit) {
    const oldest = validTimestamps[0] || now;
    const resetMs = Math.max(0, oldest + policy.windowMs - now);
    memorySlidingWindows.set(key, validTimestamps);
    return {
      allowed: false,
      limit: policy.limit,
      remaining: 0,
      resetMs,
    };
  }

  validTimestamps.push(now);
  memorySlidingWindows.set(key, validTimestamps);

  return {
    allowed: true,
    limit: policy.limit,
    remaining: policy.limit - validTimestamps.length,
    resetMs: policy.windowMs,
  };
}
