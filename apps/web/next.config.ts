import type { NextConfig } from 'next';

const config: NextConfig = {
  // Shipped as TypeScript source, so the app and the sites build the same file.
  transpilePackages: ['@walktolet/core'],
  poweredByHeader: false,
};

export default config;
