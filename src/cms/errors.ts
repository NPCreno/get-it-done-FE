/** CMS-01: errors the loaders and `cms:setup` log, described without connection details. */

/** An error's class and code only: a driver's message may name the host or the connection string. */
export function describeCmsError(err: unknown): string {
  if (err instanceof CmsTimeoutError || err instanceof CmsEmptyError) return err.message;
  const name = err instanceof Error ? err.name : typeof err;
  const e = err as { code?: unknown; cause?: { code?: unknown }; payloadInitError?: unknown } | null;
  const code = e?.code ?? e?.cause?.code;
  if (typeof code === "string" && /^[A-Z0-9_]{2,40}$/.test(code)) return `${name} (${code})`;
  // Payload marks a failed start (database unreachable, bad config); its message names the host, so say only that.
  return e?.payloadInitError === true ? `${name} (Payload could not start)` : name;
}

export class CmsTimeoutError extends Error {
  constructor(ms: number) {
    super(`timed out after ${ms} ms`);
    this.name = "CmsTimeoutError";
  }
}

export class CmsEmptyError extends Error {
  constructor(what: string) {
    super(`${what} has no published content`);
    this.name = "CmsEmptyError";
  }
}

const CONNECT_FAILURE = /cannot connect to Postgres/i;

/** Payload's own log call for an unreachable database (its message names the host): `cms/logger.ts` drops it. */
export function isConnectFailureLog(args: unknown[]): boolean {
  return args.some((a) => {
    if (typeof a === "string") return CONNECT_FAILURE.test(a);
    const msg = (a as { msg?: unknown } | null)?.msg;
    return typeof msg === "string" && CONNECT_FAILURE.test(msg);
  });
}
