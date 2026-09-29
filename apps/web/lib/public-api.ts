import { NextRequest, NextResponse } from 'next/server';
import { verifyApiKey, assertScope, checkRateLimit } from '@klyro/core';
import type { ApiKeyAuthContext, ApiKeyScope } from '@klyro/types';

// ─── Public API Response helpers ──────────────────────────────────────────────

export function publicApiError(
  message: string,
  status: number,
  code?: string
): NextResponse {
  return NextResponse.json(
    {
      error: {
        message,
        code: code ?? (status === 401 ? 'UNAUTHORIZED' : status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : status === 429 ? 'RATE_LIMIT_EXCEEDED' : 'BAD_REQUEST'),
        status,
        docs: 'https://docs.klyro.com/api',
      },
    },
    {
      status,
      headers: {
        'Content-Type':     'application/json',
        'X-Klyro-API':      '1',
        'X-Klyro-Request-Id': crypto.randomUUID(),
      },
    }
  );
}

export function publicApiSuccess<T>(data: T, meta?: Record<string, unknown>): NextResponse {
  return NextResponse.json(
    { data, ...(meta ? { meta } : {}) },
    {
      headers: {
        'Content-Type':     'application/json',
        'X-Klyro-API':      '1',
        'X-Klyro-Request-Id': crypto.randomUUID(),
      },
    }
  );
}

// ─── Middleware ───────────────────────────────────────────────────────────────

/**
 * Resolves and validates an API key from the Authorization header.
 *
 * Expected format:  Authorization: Bearer kly_live_<hex>
 *
 * Returns the auth context (keyId, orgId, scopes) on success,
 * or a NextResponse with the appropriate error on failure.
 *
 * Usage in a public API route handler:
 *
 *   const auth = await resolveApiKeyAuth(req);
 *   if (auth instanceof NextResponse) return auth;   // ← already a 401/429
 *   // auth is ApiKeyAuthContext — proceed
 */
export async function resolveApiKeyAuth(
  req: NextRequest
): Promise<ApiKeyAuthContext | NextResponse> {
  const authHeader = req.headers.get('authorization') ?? '';

  if (!authHeader.startsWith('Bearer ')) {
    return publicApiError(
      'Missing or malformed Authorization header. Expected: Authorization: Bearer kly_live_<key>',
      401,
      'MISSING_API_KEY'
    );
  }

  const rawKey = authHeader.slice(7).trim();

  if (!rawKey.startsWith('kly_live_')) {
    return publicApiError(
      'Invalid API key format. Keys must start with kly_live_',
      401,
      'INVALID_API_KEY_FORMAT'
    );
  }

  // Rate limit by key prefix (first 18 chars) to prevent brute-force enumeration.
  // We rate-limit before the DB lookup to protect the DB.
  const keyPrefix = rawKey.slice(0, 18);
  const rl = await checkRateLimit(`rl:publicApi:${keyPrefix}`, 'publicApi.read');
  if (!rl.allowed) {
    return publicApiError(
      'API key rate limit exceeded. Slow down your requests.',
      429,
      'RATE_LIMIT_EXCEEDED'
    );
  }

  const verified = await verifyApiKey(rawKey);

  if (!verified) {
    // Do NOT reveal whether the key exists, is revoked, or is expired.
    // Always return the same generic 401 to prevent enumeration.
    return publicApiError(
      'Invalid or expired API key. Check your key and try again.',
      401,
      'INVALID_API_KEY'
    );
  }

  return {
    keyId:          verified.keyId,
    organizationId: verified.organizationId,
    createdBy:      verified.createdBy,
    scopes:         verified.scopes,
  };
}

/**
 * Convenience wrapper: resolves auth AND asserts a required scope in one call.
 *
 * Usage:
 *   const auth = await resolveApiKeyWithScope(req, 'tasks:read');
 *   if (auth instanceof NextResponse) return auth;
 */
export async function resolveApiKeyWithScope(
  req: NextRequest,
  requiredScope: ApiKeyScope
): Promise<ApiKeyAuthContext | NextResponse> {
  const auth = await resolveApiKeyAuth(req);
  if (auth instanceof NextResponse) return auth;

  try {
    assertScope(auth, requiredScope);
  } catch (err: any) {
    return publicApiError(err.message, 403, 'INSUFFICIENT_SCOPE');
  }

  return auth;
}

/**
 * Returns rate limit headers to include on public API responses.
 * Helps API consumers understand how close they are to the limit.
 */
export function rateLimitHeaders(remaining: number, limit: number, resetMs: number): Record<string, string> {
  return {
    'X-RateLimit-Limit':     String(limit),
    'X-RateLimit-Remaining': String(Math.max(0, remaining)),
    'X-RateLimit-Reset':     String(Math.ceil(Date.now() / 1000 + resetMs / 1000)),
    'Retry-After':           String(Math.ceil(resetMs / 1000)),
  };
}
