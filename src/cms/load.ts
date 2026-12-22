import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { after } from "next/server";
import { cache } from "react";
import type { Payload } from "payload";
import { CODE_RELEASES, CODE_UPDATES_SETTINGS } from "../features/updates/content/releases";
import { sortReleases } from "../features/updates/select";
import type { UpdatesContent } from "../features/updates/types";
import { CODE_DEVELOPER, CODE_HOME } from "./codeContent";
import { CmsEmptyError, CmsTimeoutError, describeCmsError } from "./errors";
import { cmsEnabled } from "./enabled";
import { toDeveloperContent } from "./map/developer";
import { toHomeContent } from "./map/home";
import { toReleases, toUpdatesSettings } from "./map/updates";
import { CMS_TAGS } from "./revalidate";
import type { DeveloperSource, HomeContent } from "./types";

/**
 * CMS-01 (plan 62 §3, principle 2): the only way pages read CMS content. The site never depends on the CMS:
 * with the CMS off, on any error, after `CMS_TIMEOUT_MS`, or during `next build`, the loader returns today's code
 * content and logs one line with no connection details. Published content is cached under its tag with no
 * time-based expiry; the Payload hooks expire the tag when published content changes. Draft mode (an editor's
 * live preview) reads the latest drafts, uncached.
 */
export const CMS_TIMEOUT_MS = 3000;

export { CmsEmptyError, CmsTimeoutError, describeCmsError };

export type LoadOptions<T> = {
  label: string;
  enabled: boolean;
  fetch: () => Promise<T>;
  fallback: T;
  timeoutMs?: number;
  log?: (line: string) => void;
  /** OPS-10: after a timeout, keeps the unfinished read running once the response is sent (default `after()`). */
  keepAlive?: (work: Promise<void>) => void;
  /** OPS-10: one line when a read that timed out finishes later (default `console.warn`). */
  note?: (line: string) => void;
  now?: () => number;
};

/**
 * The fallback rule, pure apart from the timer: disabled, a failure or a timeout gives `fallback`.
 *
 * OPS-10: a timeout doesn't drop the read. It keeps running after the response (`keepAlive`), so a cold start's
 * Payload init (and any `prodMigrations`) finishes and the published content lands in `unstable_cache`; the next
 * visitor gets it from the cache. Before this, the read died with the request, so the cache never filled and the
 * pending migrations started over on every cold start.
 */
export async function loadWithFallback<T>({
  label,
  enabled,
  fetch,
  fallback,
  timeoutMs = CMS_TIMEOUT_MS,
  log = logError,
  keepAlive = keepAliveAfterResponse,
  note = logNote,
  now = Date.now,
}: LoadOptions<T>): Promise<T> {
  if (!enabled) return fallback;
  const started = now();
  // A synchronous throw becomes a rejection, so it takes the error path like any other failure.
  const work = new Promise<T>((resolve) => resolve(fetch()));
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new CmsTimeoutError(timeoutMs)), timeoutMs);
    });
    return await Promise.race([work, timeout]);
  } catch (err) {
    log(`[cms] ${label}: ${describeCmsError(err)}; serving the code content`);
    if (err instanceof CmsTimeoutError) {
      keepAlive(
        work.then(
          () => note(`[cms] ${label}: finished after ${now() - started} ms, past the timeout`),
          (late: unknown) => log(`[cms] ${label}: ${describeCmsError(late)} after the timeout`),
        ),
      );
    }
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

function logError(line: string) {
  console.error(line);
}

function logNote(line: string) {
  console.warn(line);
}

/** Outside a request (a script, a test) there is nothing to keep alive: the work runs on as a plain promise. */
function keepAliveAfterResponse(work: Promise<void>) {
  try {
    after(work);
  } catch {
    // not in a request scope
  }
}

/** `next build` never reads the CMS: nothing at build time connects to its database or runs its migrations. */
const isBuild = () => process.env.NEXT_PHASE === "phase-production-build";

async function payloadClient(): Promise<Payload> {
  // Imported lazily: with the CMS off, Payload is never loaded at all.
  const [{ getPayload }, { default: config }] = await Promise.all([import("payload"), import("@payload-config")]);
  return getPayload({ config });
}

async function fetchHome(draft: boolean): Promise<HomeContent> {
  const payload = await payloadClient();
  const [home, header, footer] = await Promise.all([
    payload.findGlobal({ slug: "home", draft, overrideAccess: true, depth: 0 }),
    payload.findGlobal({ slug: "header", overrideAccess: true, depth: 0 }),
    payload.findGlobal({ slug: "footer", overrideAccess: true, depth: 0 }),
  ]);
  if (!draft && home._status !== "published") throw new CmsEmptyError("home");
  const content = toHomeContent({ home, header, footer });
  if (!content.blocks.length) throw new CmsEmptyError("home");
  return content;
}

async function fetchDeveloper(draft: boolean): Promise<DeveloperSource> {
  const payload = await payloadClient();
  const [profile, projects, experiences] = await Promise.all([
    payload.findGlobal({ slug: "developer-profile", overrideAccess: true, depth: 1 }),
    payload.find({
      collection: "dev-projects",
      draft,
      overrideAccess: true,
      depth: 1,
      limit: 100,
      sort: "order",
      pagination: false,
      ...(draft ? {} : { where: { _status: { equals: "published" } } }),
    }),
    payload.find({ collection: "dev-experiences", overrideAccess: true, depth: 0, limit: 100, sort: "order", pagination: false }),
  ]);
  const source = toDeveloperContent(profile, projects.docs, experiences.docs, { preview: draft });
  if (!source.content.profile.name || !source.layout.length) throw new CmsEmptyError("developer-profile");
  return source;
}

/**
 * UPD-01: the `updates-page` global and every published release in one call. Releases are few and light (a few
 * change rows each), so the page, the rail, "Show older" and the sitemap all slice this one cached list instead of
 * paging the database. `depth: 1` brings each image's URL and alt text.
 */
async function fetchUpdates(draft: boolean): Promise<UpdatesContent> {
  const payload = await payloadClient();
  const [page, releases] = await Promise.all([
    payload.findGlobal({ slug: "updates-page", overrideAccess: true, depth: 0 }),
    payload.find({
      collection: "releases",
      draft,
      overrideAccess: true,
      depth: 1,
      limit: 500,
      sort: "-releaseDate",
      pagination: false,
      ...(draft ? {} : { where: { _status: { equals: "published" } } }),
    }),
  ]);
  return { settings: toUpdatesSettings(page), releases: toReleases(releases.docs) };
}

const cachedHome = unstable_cache(() => fetchHome(false), ["cms-home"], { tags: [CMS_TAGS.home], revalidate: false });
const cachedDeveloper = unstable_cache(() => fetchDeveloper(false), ["cms-developer"], { tags: [CMS_TAGS.developer], revalidate: false });
// The key carries the newest code release: a release added in code (and seeded into the CMS by a migration that runs
// outside Next, so it can't expire the tag) starts a fresh cache entry instead of serving the old list.
const cachedUpdates = unstable_cache(() => fetchUpdates(false), ["cms-updates", sortReleases(CODE_RELEASES)[0]?.version ?? ""], {
  tags: [CMS_TAGS.releases, CMS_TAGS.updatesPage],
  revalidate: false,
});

/** UPD-01: the code release history (the fallback), newest first. */
export const CODE_UPDATES: UpdatesContent = { settings: CODE_UPDATES_SETTINGS, releases: sortReleases(CODE_RELEASES) };

async function isDraft(allowDraft: boolean): Promise<boolean> {
  if (!allowDraft) return false;
  try {
    return (await draftMode()).isEnabled;
  } catch {
    return false; // outside a request
  }
}

/** The homepage blocks, header, footer and SEO text. Deduplicated per request (header, page and footer share it). */
export const getHomeContent = cache(async (): Promise<HomeContent> => {
  const enabled = cmsEnabled() && !isBuild();
  const draft = enabled && (await isDraft(true));
  return loadWithFallback({ label: "home", enabled, fetch: () => (draft ? fetchHome(true) : cachedHome()), fallback: CODE_HOME });
});

/** The portfolio content and Bento layout. `allowDraft: false` for the sitemap, which never lists drafts. */
export const getDeveloperContent = cache(async (allowDraft: boolean = true): Promise<DeveloperSource> => {
  const enabled = cmsEnabled() && !isBuild();
  const draft = enabled && (await isDraft(allowDraft));
  return loadWithFallback({ label: "developer", enabled, fetch: () => (draft ? fetchDeveloper(true) : cachedDeveloper()), fallback: CODE_DEVELOPER });
});

/**
 * UPD-01: the `/updates` settings and published releases, newest first. With the CMS off or failing, the code
 * history. An empty CMS list is a real answer (no releases published yet), not a failure. `allowDraft: false` for
 * the sitemap and the "Show older" action, which never show drafts.
 */
export const getUpdatesContent = cache(async (allowDraft: boolean = true): Promise<UpdatesContent> => {
  const enabled = cmsEnabled() && !isBuild();
  const draft = enabled && (await isDraft(allowDraft));
  return loadWithFallback({ label: "updates", enabled, fetch: () => (draft ? fetchUpdates(true) : cachedUpdates()), fallback: CODE_UPDATES });
});
