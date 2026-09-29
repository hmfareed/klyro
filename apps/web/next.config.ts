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

const nextConfig: NextConfig = {
  transpilePackages: ['@klyro/types', '@klyro/core', '@klyro/db'],
  serverExternalPackages: ['mongoose', 'mongodb', 'bcryptjs'],
  images: {
    remotePatterns: [
      // Klyro's own storage — update this to your actual storage bucket/CDN
      // when the storage infrastructure is configured (§28).
      // Example for Google Cloud Storage:
      // { protocol: 'https', hostname: 'storage.googleapis.com', pathname: '/klyro-assets/**' },
      // Example for Cloudflare R2 / S3:
      // { protocol: 'https', hostname: '*.r2.cloudflarestorage.com' },

      // Local development avatar placeholder (lh3.googleusercontent.com is Google profile photos)
      // Only include what is actually used. Remove before production.
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      },
    ],
  },
};

export default nextConfig;
