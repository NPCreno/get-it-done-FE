import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SanitizedConfig } from "payload";

/**
 * CMS-03 (plan 66): production runs with `BLOB_READ_WRITE_TOKEN` set, and the Blob storage plugin then adds a hidden
 * `_objectKey` field to `media`. The CMS-01 migrations were generated with the plugin off, so production lacked the
 * column and every `media` query failed. This builds the real config (with and without a dummy Blob token), lets the
 * Postgres adapter build its schema in memory (no connection), and checks that every table and column it would query
 * is in the latest migration snapshot. A plugin or field that adds a column without a migration fails here.
 */

type SnapshotTable = { columns: Record<string, unknown> };
type Snapshot = { tables: Record<string, SnapshotTable> };
type RawTable = { name: string; columns: Record<string, { name: string }> };
type SchemaAdapter = { init: () => Promise<void>; rawTables: Record<string, RawTable> };
type DbInit = (args: { payload: unknown }) => SchemaAdapter;

const MIGRATIONS_DIR = path.resolve(__dirname, "../../payload-migrations");

/** Payload writes a snapshot only for schema migrations; the data migrations (seed, media fill) have none. */
function latestSnapshot(): { file: string; snapshot: Snapshot } {
  const file = readdirSync(MIGRATIONS_DIR)
    .filter((name) => /^\d{8}_\d{6}_.+\.json$/.test(name))
    .sort()
    .at(-1);
  if (!file) throw new Error("no migration snapshot");
  return { file, snapshot: JSON.parse(readFileSync(path.join(MIGRATIONS_DIR, file), "utf8")) as Snapshot };
}

/** The schema the Postgres adapter would query, for the config built with these variables. */
async function expectedSchema(blobToken: string): Promise<Record<string, RawTable>> {
  vi.resetModules();
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", blobToken);
  // Never a real database: the adapter only builds its schema here and never connects.
  vi.stubEnv("DATABASE_URI_CMS", "");
  vi.stubEnv("PAYLOAD_SECRET", "");
  const config = (await (await import("@/payload.config")).default) as SanitizedConfig;
  const noop = () => undefined;
  const logger = { info: noop, warn: noop, error: noop, debug: noop, trace: noop, fatal: noop };
  // The part of a Payload instance the schema builder reads (relationship targets look up `collections[slug]`).
  const collections = Object.fromEntries(config.collections.map((collection) => [collection.slug, { config: collection }]));
  const adapter = (config.db.init as unknown as DbInit)({ payload: { config, logger, collections } });
  await adapter.init();
  return adapter.rawTables;
}

/** `table.column` pairs the config needs that the snapshot lacks. */
function missingFrom(snapshot: Snapshot, tables: Record<string, RawTable>): string[] {
  const missing: string[] = [];
  for (const table of Object.values(tables)) {
    const snap = snapshot.tables[`public.${table.name}`];
    if (!snap) {
      missing.push(`${table.name} (table)`);
      continue;
    }
    for (const column of Object.values(table.columns)) {
      if (!(column.name in snap.columns)) missing.push(`${table.name}.${column.name}`);
    }
  }
  return missing;
}

describe("CMS-03: the latest migration snapshot covers the config's schema", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["with a Blob token (production)", "vercel_blob_rw_test_dummy"],
    ["without a Blob token", ""],
  ])("every table and column exists %s", async (_label, token) => {
    const { snapshot } = latestSnapshot();
    const tables = await expectedSchema(token);
    expect(Object.keys(tables)).toContain("media");
    expect(missingFrom(snapshot, tables)).toEqual([]);
  }, 60_000);

  it("the Blob plugin's hidden media field has its column, under the name Payload queries", async () => {
    const { snapshot } = latestSnapshot();
    const media = (await expectedSchema("vercel_blob_rw_test_dummy")).media;
    const names = Object.values(media.columns).map((column) => column.name);
    expect(names).toContain("_objectkey");
    expect(snapshot.tables["public.media"].columns).toHaveProperty("_objectkey");
  }, 60_000);

  it("finds a column the snapshot lacks", () => {
    const snapshot: Snapshot = { tables: { "public.media": { columns: { id: {} } } } };
    const tables = {
      media: { name: "media", columns: { id: { name: "id" }, _objectKey: { name: "_objectkey" } } },
      other: { name: "other", columns: {} },
    };
    expect(missingFrom(snapshot, tables)).toEqual(["media._objectkey", "other (table)"]);
  });
});
