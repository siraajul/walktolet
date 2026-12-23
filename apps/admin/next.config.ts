import type { NextConfig } from 'next';

const config: NextConfig = {
  // Shipped as TypeScript source, so the app and the sites build the same file.
  transpilePackages: ['@walktolet/core'],
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        // Nobody should be able to frame a page whose buttons remove flats.
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'same-origin' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      ],
    },
  ],
};

export default config;
