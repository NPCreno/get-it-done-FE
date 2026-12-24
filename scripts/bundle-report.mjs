#!/usr/bin/env node
// PERF-03: first-load JavaScript per page, from a finished `pnpm build` (webpack).
//
// Next 16 no longer prints "First Load JS". This adds up, per page: the shared root chunks
// (`build-manifest.json` rootMainFiles) and the JS of the page's client entry plus every layout, template,
// loading, error and not-found entry on its path (what the browser loads before the page is interactive), as
// recorded by `scripts/bundle-entrypoints-plugin.mjs`. Chunks loaded later by `next/dynamic` or `import()` are
// not first-load and are not counted. Sizes are gzip (level 9), close to what Vercel serves.
//
//   pnpm bundle:report            table of every page
//   pnpm bundle:report --json     the same as JSON (for a before/after diff)
//   pnpm bundle:report --check    exit 1 when a page is over its limit in bundle-budget.json
//
// bundle-budget.json maps a route (as printed) to a KiB limit; "*" is the limit for a route not listed.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { ENTRYPOINTS_FILE } from './bundle-entrypoints-plugin.mjs';
import { firstLoadEntries, routeOf, overBudget } from './bundle-rules.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const nextDir = join(root, '.next');
const args = new Set(process.argv.slice(2));

const entrypointsPath = join(nextDir, ENTRYPOINTS_FILE);
if (!existsSync(entrypointsPath)) {
  console.error('[bundle] no bundle-entrypoints.json: run `pnpm build` first');
  process.exit(2);
}

const entrypoints = JSON.parse(readFileSync(entrypointsPath, 'utf8'));
const buildManifest = JSON.parse(readFileSync(join(nextDir, 'build-manifest.json'), 'utf8'));
const shared = buildManifest.rootMainFiles.filter((f) => f.endsWith('.js'));

const sizeCache = new Map();
function gzipSize(file) {
  if (!sizeCache.has(file)) {
    const full = join(nextDir, file);
    sizeCache.set(file, existsSync(full) ? gzipSync(readFileSync(full), { level: 9 }).length : 0);
  }
  return sizeCache.get(file);
}
const kib = (bytes) => +(bytes / 1024).toFixed(1);

const pages = Object.keys(entrypoints)
  .filter((name) => /^app\/.+\/page$/.test(name) || name === 'app/page')
  .map((page) => {
    const files = new Set(shared);
    for (const entry of firstLoadEntries(page, entrypoints)) for (const f of entrypoints[entry]) files.add(f);
    const bytes = [...files].reduce((sum, f) => sum + gzipSize(f), 0);
    const ownBytes = entrypoints[page].reduce((sum, f) => sum + gzipSize(f), 0);
    return { route: routeOf(page), firstLoadKiB: kib(bytes), pageKiB: kib(ownBytes), files: files.size };
  })
  .filter((p) => !p.route.startsWith('/_'))
  .sort((a, b) => a.route.localeCompare(b.route));

const report = { sharedKiB: kib(shared.reduce((sum, f) => sum + gzipSize(f), 0)), pages };

if (args.has('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`First-load JS per page, gzip (shared by all: ${report.sharedKiB} KiB)\n`);
  const width = Math.max(...pages.map((p) => p.route.length));
  console.log(`${'Route'.padEnd(width)}  First load   Page entry`);
  for (const p of pages) {
    console.log(`${p.route.padEnd(width)}  ${String(p.firstLoadKiB).padStart(7)} KiB  ${String(p.pageKiB).padStart(7)} KiB`);
  }
}

if (args.has('--check')) {
  const budget = JSON.parse(readFileSync(join(root, 'bundle-budget.json'), 'utf8'));
  const over = overBudget(pages, budget.routes ?? {});
  if (over.length) {
    console.error('\n[bundle] over budget:');
    for (const o of over) console.error(`  ${o.route}: ${o.firstLoadKiB} KiB > ${o.limit} KiB`);
    console.error('Shrink the page (next/dynamic for a heavy client island) or, if the growth is wanted, raise its limit in bundle-budget.json in the same PR.');
    process.exit(1);
  }
  console.log('\n[bundle] every page is within budget');
}
