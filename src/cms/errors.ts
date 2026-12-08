/** CMS-01: errors the loaders and `cms:setup` log, described without connection details. */

/** An error's class and code only: a driver's message may name the host or the connection string. */
export function describeCmsError(err: unknown): string {
  if (err instanceof CmsTimeoutError || err instanceof CmsEmptyError) return err.message;
  const name = err instanceof Error ? err.name : typeof err;
  const code = (err as { code?: unknown })?.code;
  return typeof code === "string" && /^[A-Z0-9_]{2,40}$/.test(code) ? `${name} (${code})` : name;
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
