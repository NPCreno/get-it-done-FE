import { revalidatePath, revalidateTag } from "next/cache";

/** CMS-01 (plan 62 §3): the cache tags of the loaders. UPD-01 adds the release history and its page settings. */
export const CMS_TAGS = { home: "cms:home", developer: "cms:developer", releases: "cms:releases", updatesPage: "cms:updates-page" } as const;
export type CmsTag = (typeof CMS_TAGS)[keyof typeof CMS_TAGS];

type Doc = { _status?: string | null } | null | undefined;

/** The part of a Payload hook's arguments this module reads. */
export type RevalidateArgs = {
  doc?: Doc;
  previousDoc?: Doc;
  req?: { query?: Record<string, unknown> | null; context?: Record<string, unknown> | null } | null;
  context?: Record<string, unknown> | null;
};

const isTrue = (v: unknown) => v === true || v === "true";

/**
 * Whether a save changed what readers see.
 * - A draft save or an autosave (`?draft=true` / `?autosave=true`) never does: the published version is untouched.
 * - Publishing does (`_status: 'published'`), and so does unpublishing (the document was published before).
 * - A document without drafts (no `_status`) always does.
 * - `context.disableRevalidate` (the seed migration and `cms:setup`, which run outside Next) never does.
 */
export function shouldRevalidate({ doc, previousDoc, req, context }: RevalidateArgs): boolean {
  if (isTrue(context?.disableRevalidate) || isTrue(req?.context?.disableRevalidate)) return false;
  if (isTrue(req?.query?.draft) || isTrue(req?.query?.autosave)) return false;
  const status = doc?._status;
  if (status === undefined || status === null) return true;
  return status === "published" || previousDoc?._status === "published";
}

/** Swappable in tests. */
export const cacheApi = {
  revalidateTag: (tag: string) => revalidateTag(tag, { expire: 0 }),
  revalidatePath: (path: string) => revalidatePath(path),
};

/**
 * Expires `tag` (one or several; and the sitemap, for projects and releases) when published content changed. `{ expire: 0 }`: the next
 * request reads fresh content, not a stale copy (Next 16's `revalidateTag` needs a profile). Outside a Next
 * request (a CLI script) there is no cache to expire, so a failure is ignored.
 */
export function revalidateCms(tag: CmsTag | CmsTag[], args: RevalidateArgs, { sitemap = false }: { sitemap?: boolean } = {}): boolean {
  if (!shouldRevalidate(args)) return false;
  try {
    for (const t of Array.isArray(tag) ? tag : [tag]) cacheApi.revalidateTag(t);
    if (sitemap) cacheApi.revalidatePath("/sitemap.xml");
  } catch {
    /* not inside a Next request: nothing is cached */
  }
  return true;
}

/** Payload hooks for a collection or global whose content `tag` caches. */
export function revalidateHooks(tag: CmsTag | CmsTag[], opts: { sitemap?: boolean } = {}) {
  const run = (args: RevalidateArgs) => {
    revalidateCms(tag, args, opts);
  };
  return {
    afterChange: [
      (args: RevalidateArgs & { doc: unknown }) => {
        run(args);
        return args.doc;
      },
    ],
    afterDelete: [
      (args: RevalidateArgs & { doc: unknown }) => {
        // A deleted document was visible only if it was published (or has no drafts).
        run({ doc: args.doc as Doc, previousDoc: args.doc as Doc, context: args.context ?? args.req?.context });
        return args.doc;
      },
    ],
  };
}
