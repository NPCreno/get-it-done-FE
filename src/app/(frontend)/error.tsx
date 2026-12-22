"use client";
import RouteError from "@/app/components/errors/RouteError";
import { ERROR_COPY } from "@/app/components/errors/errorCopy";

/**
 * ARCH-04: the site's catch-all route error (auth pages, /demo, OAuth consent, /developer, and anything without
 * a closer `error.tsx`), full screen under the root layout, so theme and providers still apply.
 */
export default function SiteError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} place="page" homeHref="/" homeLabel={ERROR_COPY.homePublic} />;
}
