"use client";
import RouteError from "@/app/components/errors/RouteError";
import { ERROR_COPY } from "@/app/components/errors/errorCopy";

/** ARCH-04: a marketing page (`/`, `/pricing`, `/updates`) that failed, between the shell's top and its footer. */
export default function MarketingError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} place="section" homeHref="/" homeLabel={ERROR_COPY.homePublic} />;
}
