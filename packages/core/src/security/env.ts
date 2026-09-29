import { z } from '@klyro/types';

/**
 * Centralized Environment Schema (§3, §4).
 * Validates cryptographic secrets, connection URIs, and service configs.
 * Production builds MUST fail to boot if any required secret is missing or insecure.
 */
export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  // Cryptographic secrets (§2, §3, §4) - minimum 32 characters required
  AUTH_SECRET: z
    .string()
    .min(32, 'AUTH_SECRET must be at least 32 characters long for production cryptographic security.'),

  ENCRYPTION_KEY: z
    .string()
    .min(32, 'ENCRYPTION_KEY must be at least 32 characters long for AES-256-GCM.'),

  REALTIME_JWT_SECRET: z
    .string()
    .min(32, 'REALTIME_JWT_SECRET must be at least 32 characters long.'),

  // Databases & Storage (§63)
  MONGODB_URI: z.string().optional(),
  REDIS_URL: z.string().optional(),

  // Google OAuth OIDC (§12, §13)
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // Resend Email Verification & Password Resets
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default('Klyro <noreply@klyro.dev>'),

  // LiveKit WebRTC Meetings (§27)
  LIVEKIT_API_KEY: z.string().optional(),
  LIVEKIT_API_SECRET: z.string().optional(),
  LIVEKIT_URL: z.string().optional(),

  // AI Assistant Integrations (§12)
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),

  // URLs
  NEXT_PUBLIC_APP_URL: z.string().default('http://localhost:3000'),
  NEXT_PUBLIC_REALTIME_URL: z.string().default('http://localhost:3001'),
});

export type Env = z.infer<typeof EnvSchema>;

let _cachedEnv: Env | null = null;

/**
 * Validates application environment variables against the centralized schema (§3).
 * In production: throws a fatal error if any configuration issue exists.
 * In development: logs descriptive warnings for optional services.
 */
export function validateEnv(rawEnv: Record<string, any> = process.env): Env {
  if (_cachedEnv) return _cachedEnv;

  const result = EnvSchema.safeParse(rawEnv);

  if (!result.success) {
    const errorDetails = result.error.issues
      .map((issue: any) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');

    const message = `[FATAL SECURITY CONFIGURATION ERROR] Environment variable validation failed:\n${errorDetails}`;

    if (process.env.NODE_ENV === 'production') {
      throw new Error(message);
    } else {
      console.warn(`[CONFIG WARNING] Missing or weak environment settings:\n${errorDetails}`);
    }
  }

  _cachedEnv = (result.success ? result.data : rawEnv) as Env;
  return _cachedEnv;
}
