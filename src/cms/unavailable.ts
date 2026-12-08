import { describeCmsError } from "./errors";

/** CMS-01: what `/admin` and `/cms-api` say when Payload can't start (the database is down or unreachable). */
export const CMS_UNAVAILABLE = "The CMS is unavailable right now. The site is showing its built-in content. Try again in a minute.";

/** One line, without connection details (the same rule as the page loaders). */
export function logCmsFailure(label: string, err: unknown, log: (line: string) => void = (l) => console.error(l)) {
  log(`[cms] ${label}: ${describeCmsError(err)}`);
}
