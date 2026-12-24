import { withPayload } from '@payloadcms/next/withPayload';
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import { BundleEntrypointsPlugin } from './scripts/bundle-entrypoints-plugin.mjs';

// NEXT-16 (plan 61): `pnpm build` runs `next build --webpack` because /developer mobile LCP regresses under Turbopack
// builds (Lighthouse Performance 90-92 vs 96-98); `next dev` uses Turbopack.
/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => {
  // NEXT_PUBLIC_API_URL is compiled into browser code: fail the build, not the page.
  if (phase === PHASE_PRODUCTION_BUILD) {
    const url = process.env.NEXT_PUBLIC_API_URL;
    if (!url || !/^https?:\/\/[^\s]+$/.test(url)) {
      throw new Error('NEXT_PUBLIC_API_URL must be set to an absolute http(s) URL at build time.');
    }
    // CMS-01: Payload 3.94 needs Node ^22.23.5 || ^24.22.3 || >=26.13.1. Vercel's "22.x" prints no patch version,
    // so the build log names it (a log only: the build must not change behaviour on its own).
    console.warn(`[build] Node ${process.version}`);
  }
  return {
    output: 'standalone',
    // R1: development-only pages are named page.dev.tsx (the kit gallery /dev/kit). Only the dev server sees
    // that extension, so a production build never contains them.
    pageExtensions: phase === PHASE_DEVELOPMENT_SERVER ? ['dev.tsx', 'tsx', 'ts', 'jsx', 'js'] : ['tsx', 'ts', 'jsx', 'js'],
    // RD-6: put <title>, the description, canonical and OG tags in <head> for every client. Next streams metadata
    // into <body> for clients it doesn't list as bots; our metadata is static, so waiting for it costs nothing,
    // and tools outside that list (Lighthouse, some link previews) then read it from <head>.
    htmlLimitedBots: /.*/,
    // CMS-01: no X-Powered-By on any page (withPayload would otherwise add "Next.js, Payload" everywhere).
    poweredByHeader: false,
    // ARCH-04: two root layouts (site, CMS admin), so an unmatched URL gets `src/app/global-not-found.tsx`.
    experimental: { globalNotFound: true },
    // PERF-03: a production client build records which JS each page loads (`.next/bundle-entrypoints.json`), read by
    // `pnpm bundle:report` and the CI bundle budget. withPayload chains this function.
    webpack: (webpackConfig, { isServer, dev }) => {
      if (!isServer && !dev) webpackConfig.plugins.push(new BundleEntrypointsPlugin());
      return webpackConfig;
    },
    images: {
      // CMS-01: portfolio images uploaded to Vercel Blob.
      remotePatterns: [{ protocol: 'https', hostname: '*.public.blob.vercel-storage.com' }],
      // DEV-03 (plan 67 §3): AVIF first, then WebP. The portfolio shots ask for quality 90 (`SHOT_QUALITY`); Next 16
      // refuses a quality that isn't listed here, and 75 stays the default for every other image.
      formats: ['image/avif', 'image/webp'],
      qualities: [75, 90],
    },
    async headers() {
      return [
        // FEAT-07d: the OAuth consent page must never be framed (clickjacking an Allow click). SEC-10: its CSP
        // (with frame-ancestors 'none') comes from the proxy with the rest of the site's (`src/lib/csp.ts`).
        {
          source: '/oauth/:path*',
          headers: [{ key: 'X-Frame-Options', value: 'DENY' }],
        },
        // CMS-01: the Payload admin may frame only itself (its live preview); nobody else may frame it. SEC-10: this
        // enforced frame-ancestors stays while the admin's full policy is Report-Only (the proxy sends that one).
        {
          source: '/admin/:path*',
          headers: [
            { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
            { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          ],
        },
      ];
    },
  };
};

/**
 * CMS-01 (plan 62 §1): Payload's Next integration (bundling rules for its server packages). withPayload also adds a
 * `Critical-CH: Sec-CH-Prefers-Color-Scheme` rule on every path, which makes Chrome retry a first visit to read the
 * hint; only the admin uses it, so that rule is scoped to /admin.
 */
const scopePayloadHeaders = (config) => ({
  ...config,
  async headers() {
    const rules = (await config.headers?.()) ?? [];
    return rules.map((rule) =>
      rule.source === '/:path*' && rule.headers.some((h) => h.key === 'Critical-CH') ? { ...rule, source: '/admin/:path*' } : rule
    );
  },
});

const config = (phase) => scopePayloadHeaders(withPayload(nextConfig(phase)));

export default config;
