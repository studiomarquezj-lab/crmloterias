import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@crm/contracts'],
  poweredByHeader: false,
};

export default nextConfig;
