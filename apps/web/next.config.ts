import type { NextConfig } from 'next';
import fs from 'node:fs';
import path from 'node:path';

// Automatically load root monorepo .env in development if not already loaded into process.env
if (!process.env.AUTH_SECRET) {
  const rootEnv = path.resolve(__dirname, '../../.env');
  if (fs.existsSync(rootEnv) && typeof (process as any).loadEnvFile === 'function') {
    try {
      (process as any).loadEnvFile(rootEnv);
    } catch {
      // Ignore env loading errors
    }
  }
}

const isDev = process.env.NODE_ENV === 'development';

/**
 * Security headers applied to every response.
 *
 * Enforcement policy:
 *  - HSTS: enforced in production only (no HTTPS in local dev)
 *  - CSP: report-only in dev so it never breaks development; enforced in production
 *  - All other headers: always applied
 *
 * References: OWASP Secure Headers Project, NIST SP 800-53
 */
const securityHeaders = [
  // Prevent browsers from MIME-sniffing a response away from the declared Content-Type
  { key: 'X-Content-Type-Options', value: 'nosniff' },

  // Deny framing entirely to prevent clickjacking
  { key: 'X-Frame-Options', value: 'DENY' },

  // Limit referrer info to same-origin only
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },

  // Lock down browser API surface (camera/mic/geo require explicit grant)
  {
    key: 'Permissions-Policy',
    value: [
      'camera=(self)',
      'microphone=(self)',
      'geolocation=()',
      'interest-cohort=()',
      'payment=()',
      'usb=()',
    ].join(', '),
  },

  // HTTP Strict Transport Security — production only (local dev runs on HTTP)
  ...(isDev
    ? []
    : [
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains; preload', // 2 years
        },
      ]),

  // Content-Security-Policy
  // ⚠️  Report-only in dev for visibility; enforced in production.
  // Tune this alongside your CDN, storage, and video provider URLs.
  {
    key: isDev ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      // Scripts: self + Next.js inline scripts (nonce approach preferred — TODO)
      "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
      // Styles: self + Tailwind inline
      "style-src 'self' 'unsafe-inline'",
      // Images: self + Google profile photos + GitHub avatars + data URIs
      "img-src 'self' data: blob: https://lh3.googleusercontent.com https://avatars.githubusercontent.com",
      // Fonts: self only
      "font-src 'self'",
      // WebSockets: self + realtime server
      `connect-src 'self' ${process.env.NEXT_PUBLIC_REALTIME_URL || 'http://localhost:4000'} https://accounts.google.com`,
      // Frames: deny all
      "frame-ancestors 'none'",
      // Form submissions: self only
      "form-action 'self'",
      // Base URI: self only (prevent base tag injection)
      "base-uri 'self'",
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  transpilePackages: ['@klyro/types', '@klyro/core', '@klyro/db'],
  serverExternalPackages: ['mongoose', 'mongodb', 'bcryptjs'],

  async headers() {
    return [
      {
        // Apply security headers to every route
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },

  images: {
    remotePatterns: [
      // Klyro's own storage — update this to your actual storage bucket/CDN
      // when the storage infrastructure is configured (§28).
      // Example for Cloudflare R2 / S3:
      // { protocol: 'https', hostname: '*.r2.cloudflarestorage.com' },

      // Google profile photos (OAuth)
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      // GitHub profile photos
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      },
    ],
  },
};

export default nextConfig;
