// PERF-03: pure rules for `scripts/bundle-report.mjs` (tested in src/__tests__/bundleRules.test.ts).

const BOUNDARIES = ['layout', 'template', 'loading', 'error', 'not-found'];

/** `app/(frontend)/(routes)/projects/[id]/page` -> `/projects/[id]` (route groups and `page` dropped). */
export function routeOf(entryName) {
  const parts = entryName
    .replace(/^app\//, '')
    .replace(/(^|\/)page$/, '')
    .split('/')
    .filter((part) => part && !/^\(.*\)$/.test(part));
  return `/${parts.join('/')}`;
}

/** The page entry plus every layout/template/loading/error/not-found entry in it or above it that the build has. */
export function firstLoadEntries(pageEntry, entrypoints) {
  const dirs = pageEntry.replace(/\/page$/, '').split('/');
  const out = [];
  for (let i = 1; i <= dirs.length; i += 1) {
    const dir = dirs.slice(0, i).join('/');
    for (const kind of BOUNDARIES) if (entrypoints[`${dir}/${kind}`]) out.push(`${dir}/${kind}`);
  }
  out.push(pageEntry);
  return out;
}

/** Pages whose first load is over their own limit, or over "*" when they have none. */
export function overBudget(pages, limits) {
  return pages
    .map((p) => ({ ...p, limit: limits[p.route] ?? limits['*'] }))
    .filter((p) => typeof p.limit === 'number' && p.firstLoadKiB > p.limit);
}
