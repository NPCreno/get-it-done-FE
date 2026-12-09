/**
 * DEV-03 (plan 67 §4): `pnpm cms:portfolio-media`, run once by the user against the production CMS after the
 * v1.8.0 release, with `DATABASE_URI_CMS`, `PAYLOAD_SECRET` and `BLOB_READ_WRITE_TOKEN` set in the shell (the guard
 * `scripts/cms-setup-guard.mjs` refuses without the first two). It uploads the HD masters from
 * `../design/portfolio-shots` (or `PORTFOLIO_SHOTS_DIR`) into Media and links them to the portfolio's media rows
 * (`attachPortfolioMedia`). Safe to run again. It prints counts and file names only, never connection details.
 * Claude never runs it against production.
 *
 * It runs outside Next, so it can't expire the pages' cache: the pages show the uploads after the next publish of
 * a portfolio document in /admin (until then they show the same HD shots from `public/developer/`).
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { getPayload, type SanitizedConfig } from "payload";
import { CODE_DEVELOPER } from "./codeContent";
import { blobEnabled } from "./enabled";
import { describeCmsError } from "./errors";
import { attachPortfolioMedia, describePortfolioMedia, isUploadOf } from "./seed/portfolioMedia";

const out = (line: string) => process.stdout.write(`cms:portfolio-media: ${line}\n`);

/** A problem the user can fix: its message is safe to show. */
class MediaScriptError extends Error {}

export function shotsDir(env: Record<string, string | undefined> = process.env, cwd = process.cwd()): string {
  return path.resolve(cwd, env.PORTFOLIO_SHOTS_DIR?.trim() || "../design/portfolio-shots");
}

async function main(config: SanitizedConfig) {
  const dir = shotsDir();
  if (!existsSync(dir)) throw new MediaScriptError("the masters folder doesn't exist (set PORTFOLIO_SHOTS_DIR).");
  const payload = await getPayload({ config });
  out(`storage: ${blobEnabled() ? "Vercel Blob" : "local disk (media/)"}`);
  // A new object for every call: the storage plugin writes flags into `context` (`skipCloudStorage` after an upload),
  // and a shared object made every later upload skip Vercel Blob. No Next request here, so there is no cache to
  // expire (see above).
  const base = () => ({ overrideAccess: true, depth: 0, context: { disableRevalidate: true } }) as const;
  const result = await attachPortfolioMedia(
    {
      findLatest: async (slug) => {
        const found = await payload.find({ collection: "dev-projects", where: { slug: { equals: slug } }, limit: 1, draft: true, ...base() });
        return found.docs[0];
      },
      findMedia: async (filename) => {
        // `like` is a substring match; `isUploadOf` keeps only this master's name or Payload's `-N` rename of it.
        const stem = filename.replace(/\.png$/, "");
        const found = await payload.find({ collection: "media", where: { filename: { like: stem } }, sort: "id", limit: 100, ...base() });
        return found.docs.find((d) => isUploadOf(filename, d.filename))?.id;
      },
      hasMaster: (filename) => existsSync(path.join(dir, filename)),
      upload: async (shot) => {
        const doc = await payload.create({
          collection: "media",
          data: { alt: shot.alt, ...(shot.caption ? { caption: shot.caption } : {}) },
          filePath: path.join(dir, shot.filename),
          ...base(),
        });
        return doc.id;
      },
      update: async (id, data, { draft }) => {
        await payload.update({ collection: "dev-projects", id, data, draft, ...base() });
      },
    },
    CODE_DEVELOPER
  );
  for (const line of describePortfolioMedia(result)) out(line);
  out("done.");
}

/** Payload's CLI runs this (`payload cms-portfolio-media`, the `bin` entry in payload.config.ts) and awaits it. */
export async function script(config: SanitizedConfig) {
  try {
    await main(config);
    process.exit(0);
  } catch (err: unknown) {
    // Our own messages, else only the error class and code: never the connection string or a token.
    process.stderr.write(`cms:portfolio-media failed: ${err instanceof MediaScriptError ? err.message : describeCmsError(err)}\n`);
    process.exit(1);
  }
}
