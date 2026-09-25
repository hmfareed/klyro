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
  'api.read': { limit: 300, windowMs: 60 * 1000 },
  'api.write': { limit: 120, windowMs: 60 * 1000 },
};

const globalRateLimitStore = globalThis as unknown as {
  __klyro_sliding_windows?: Map<string, number[]>;
};
if (!globalRateLimitStore.__klyro_sliding_windows) {
  globalRateLimitStore.__klyro_sliding_windows = new Map<string, number[]>();
}
const memorySlidingWindows = globalRateLimitStore.__klyro_sliding_windows;

export async function checkRateLimit(
  key: string,
  policyName: keyof typeof RATE_LIMIT_POLICIES
): Promise<{ allowed: boolean; limit: number; remaining: number; resetMs: number }> {
  const policy = RATE_LIMIT_POLICIES[policyName] || { limit: 100, windowMs: 60 * 1000 };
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
