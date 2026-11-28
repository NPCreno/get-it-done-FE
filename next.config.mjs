import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants.js';

/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => {
  // NEXT_PUBLIC_API_URL is compiled into browser code: fail the build, not the page.
  if (phase === PHASE_PRODUCTION_BUILD) {
    const url = process.env.NEXT_PUBLIC_API_URL;
    if (!url || !/^https?:\/\/[^\s]+$/.test(url)) {
      throw new Error('NEXT_PUBLIC_API_URL must be set to an absolute http(s) URL at build time.');
    }
  }
  return {
    output: 'standalone',
    // R1: development-only pages are named page.dev.tsx (the kit gallery /dev/kit). Only the dev server sees
    // that extension, so a production build never contains them.
    pageExtensions: phase === PHASE_DEVELOPMENT_SERVER ? ['dev.tsx', 'tsx', 'ts', 'jsx', 'js'] : ['tsx', 'ts', 'jsx', 'js'],
    // FEAT-07d: the OAuth consent page must never be framed (clickjacking an Allow click).
    async headers() {
      return [
        {
          source: '/oauth/:path*',
          headers: [
            { key: 'X-Frame-Options', value: 'DENY' },
            { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          ],
        },
      ];
    },
  };
};

export default nextConfig;
