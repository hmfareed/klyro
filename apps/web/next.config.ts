import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@klyro/types', '@klyro/core', '@klyro/db'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
};

export default nextConfig;
