import { randomBytes } from "node:crypto";
import path from "node:path";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { cmsLogger } from "./cms/logger";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { vercelBlobStorage } from "@payloadcms/storage-vercel-blob";
import { buildConfig, type EmailAdapter } from "payload";
import sharp from "sharp";
import { CmsUsers } from "./cms/collections/cmsUsers";
import { DevExperiences, DevProjects } from "./cms/collections/developer";
import { Media } from "./cms/collections/media";
import { Releases } from "./cms/collections/releases";
import { blobEnabled, cmsEnabled } from "./cms/enabled";
import { DeveloperProfileGlobal } from "./cms/globals/developerProfile";
import { Footer, Header, Home } from "./cms/globals/home";
import { UpdatesPageGlobal } from "./cms/globals/updatesPage";
import { siteUrl } from "./lib/siteUrl";
import { migrations } from "./payload-migrations";

/**
 * CMS-01 (plan 62 §1): Payload 3 for the homepage and the `/developer` portfolio (UPD-01: and the `/updates` release
 * history). It has its own database
 * (`DATABASE_URI_CMS`), its own editors and its own cookie. With the CMS off (`cmsEnabled()` false) this config
 * still builds, but nothing ever initialises Payload: the routes answer 404 and the pages use the code content.
 */
// The project root is the working directory for `next` and the Payload CLI alike (no import.meta: the CLI may load
// this file as CommonJS).
const dirname = path.resolve(process.cwd(), "src");
const enabled = cmsEnabled();
const origin = siteUrl().origin;

/** CMS-01: the CMS sends no email. Without an adapter Payload prints each message (reset links included) to the log. */
const noEmail: EmailAdapter = () => ({
  name: "none",
  defaultFromAddress: "cms@invalid.invalid",
  defaultFromName: "Get It Done CMS",
  sendEmail: async () => undefined,
});

const postgres = postgresAdapter({
  pool: { connectionString: process.env.DATABASE_URI_CMS || "postgres://cms-off.invalid:5432/off" },
  // Never push the schema: the committed migrations are what runs, locally too.
  push: false,
  // The database is created by hand (plan 62 §8); never let a wrong URL create one.
  disableCreateDatabase: true,
  migrationDir: path.resolve(dirname, "payload-migrations"),
  // Pending migrations run when Payload starts in production (no build-command change).
  prodMigrations: migrations,
});

/**
 * When the database can't be reached, the adapter rejects an internal "initializing" promise that nothing awaits,
 * so every failed request also logged `unhandledRejection: undefined`. The failure itself still reaches the caller
 * (getPayload throws); this only marks that promise as handled.
 */
const db: typeof postgres = {
  ...postgres,
  init: (args) => {
    const adapter = postgres.init(args);
    (adapter as { initializing?: Promise<unknown> }).initializing?.catch(() => undefined);
    return adapter;
  },
};

export default buildConfig({
  // Off: a random secret per process, so no predictable value ever exists (nothing uses it while off).
  secret: enabled ? process.env.PAYLOAD_SECRET! : randomBytes(32).toString("hex"),
  serverURL: origin,
  cors: [origin],
  csrf: [origin],
  cookiePrefix: "gid-cms",
  telemetry: false,
  email: noEmail,
  logger: cmsLogger,
  graphQL: { disable: true },
  routes: { admin: "/admin", api: "/cms-api" },
  admin: {
    user: CmsUsers.slug,
    importMap: { baseDir: dirname, importMapFile: path.resolve(dirname, "app/(payload)/admin/importMap.js") },
    meta: { titleSuffix: " · Get It Done CMS" },
    // ANL-01: the admin analytics page (admins only, checked in the view) and its sidebar link.
    components: {
      views: { analytics: { Component: "/cms/views/AnalyticsView#AnalyticsView", path: "/analytics", exact: false } },
      afterNavLinks: ["/cms/components/AnalyticsNavLink#AnalyticsNavLink"],
    },
  },
  collections: [CmsUsers, Media, DevProjects, DevExperiences, Releases],
  globals: [Home, Header, Footer, DeveloperProfileGlobal, UpdatesPageGlobal],
  editor: lexicalEditor(),
  sharp,
  db,
  plugins: blobEnabled()
    ? [
        vercelBlobStorage({
          collections: { media: { disablePayloadAccessControl: true } },
          token: process.env.BLOB_READ_WRITE_TOKEN,
        }),
      ]
    : [],
  // `pnpm cms:setup` (plan 62 §4): migrations, then the first editor. `pnpm cms:portfolio-media` (plan 67 §4): the HD
  // portfolio shots into Media. Both are run by the user only.
  bin: [
    { key: "cms-setup", scriptPath: path.resolve(dirname, "cms/setup.ts") },
    { key: "cms-portfolio-media", scriptPath: path.resolve(dirname, "cms/portfolioMedia.ts") },
  ],
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
});
