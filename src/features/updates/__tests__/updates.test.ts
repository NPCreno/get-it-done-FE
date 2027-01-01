import { afterEach, describe, expect, it, vi } from "vitest";
import { CODE_RELEASES, CODE_UPDATES_SETTINGS } from "../content/releases";
import {
  compareVersions,
  filterReleases,
  formatReleaseDate,
  groupChanges,
  initialView,
  isExpandable,
  isReleaseLinkUrl,
  isVersion,
  olderThan,
  parseTypeParam,
  presentTypes,
  releaseDescription,
  sortReleases,
  stubsOf,
  updatesPath,
} from "../select";
import { CHANGE_TYPES, type Release } from "../types";
import { toRelease, toReleaseChange, toReleaseDay, toReleases, toUpdatesSettings } from "@/cms/map/updates";
import { toReleaseDoc, UPDATES_LINK, withUpdatesLink } from "@/cms/seed/releaseDocs";
import { cacheApi, CMS_TAGS, revalidateCms } from "@/cms/revalidate";
import type { Release as ReleaseDoc } from "@/payload-types";

const rel = (version: string, releaseDate: string, types: Release["changes"][number]["type"][] = ["new"]): Release => ({
  version,
  releaseDate,
  releaseType: "minor",
  headline: `Release ${version}`,
  changes: types.map((type, i) => ({ type, area: "tasks", text: `${type} ${i}` })),
});

describe("UPD-01 release ordering", () => {
  it("compares versions as semver, not strings", () => {
    expect(compareVersions("1.10.0", "1.9.0")).toBeGreaterThan(0);
    expect(compareVersions("2.0.0", "10.0.0")).toBeLessThan(0);
    expect(compareVersions("1.2.3", "1.2.3")).toBe(0);
  });

  it("sorts newest first by date, then by version on the same day", () => {
    const sorted = sortReleases([rel("1.4.0", "2026-12-08"), rel("1.10.0", "2026-12-08"), rel("1.3.0", "2026-12-06"), rel("1.9.0", "2026-12-09")]);
    expect(sorted.map((r) => r.version)).toEqual(["1.9.0", "1.10.0", "1.4.0", "1.3.0"]);
  });

  it("keeps the code history valid, unique and newest first", () => {
    const versions = CODE_RELEASES.map((r) => r.version);
    expect(new Set(versions).size).toBe(versions.length);
    expect(versions.every(isVersion)).toBe(true);
    expect(sortReleases(CODE_RELEASES).map((r) => r.version)).toEqual(["1.10.0", "1.9.5", "1.9.4", "1.9.3", "1.9.2", "1.9.1", "1.9.0", "1.8.0", "1.7.0", "1.6.0", "1.5.0", "1.4.0", "1.3.0", "1.2.0", "1.1.0", "1.0.0"]);
    for (const r of CODE_RELEASES) {
      expect(r.changes.length).toBeGreaterThan(0);
      expect(r.headline.length).toBeLessThanOrEqual(120);
      for (const c of r.changes) expect(c.text.length).toBeLessThanOrEqual(160);
    }
  });
});

describe("UPD-01 change rows", () => {
  it("groups by type in the fixed order, keeping editor order inside a group", () => {
    const groups = groupChanges([
      { type: "fixed", area: "tasks", text: "f1" },
      { type: "new", area: "tasks", text: "n1" },
      { type: "fixed", area: "chat", text: "f2" },
      { type: "removed", area: "other", text: "r1" },
    ]);
    expect(groups.map((g) => g.type)).toEqual(["new", "fixed", "removed"]);
    expect(groups[1].changes.map((c) => c.text)).toEqual(["f1", "f2"]);
  });

  it("opens a row only when it has details, an image or a link", () => {
    expect(isExpandable({ type: "new", area: "tasks", text: "x" })).toBe(false);
    expect(isExpandable({ type: "new", area: "tasks", text: "x", details: "more" })).toBe(true);
    expect(isExpandable({ type: "new", area: "tasks", text: "x", link: { url: "/x", label: "Learn more" } })).toBe(true);
  });

  it("accepts only site paths and https links", () => {
    expect(isReleaseLinkUrl("/developer")).toBe(true);
    expect(isReleaseLinkUrl("https://example.com/a")).toBe(true);
    expect(isReleaseLinkUrl("//evil.example")).toBe(false);
    expect(isReleaseLinkUrl("/\\evil")).toBe(false);
    expect(isReleaseLinkUrl("http://example.com")).toBe(false);
    expect(isReleaseLinkUrl("javascript:alert(1)")).toBe(false);
    expect(isReleaseLinkUrl("")).toBe(false);
  });
});

describe("UPD-01 filter and paging", () => {
  const list = sortReleases([
    rel("1.5.0", "2026-12-05", ["new", "fixed"]),
    rel("1.4.0", "2026-12-04", ["improved"]),
    rel("1.3.0", "2026-12-03", ["fixed"]),
    rel("1.2.0", "2026-12-02", ["new"]),
    rel("1.1.0", "2026-12-01", ["fixed", "security"]),
  ]);

  it("reads ?type= as one known type, else All", () => {
    expect(parseTypeParam("fixed")).toBe("fixed");
    expect(parseTypeParam(["security", "new"])).toBe("security");
    expect(parseTypeParam("bogus")).toBeUndefined();
    expect(parseTypeParam(undefined)).toBeUndefined();
  });

  it("filters to releases with that type and only its rows", () => {
    const fixed = filterReleases(list, "fixed");
    expect(fixed.map((r) => r.version)).toEqual(["1.5.0", "1.3.0", "1.1.0"]);
    expect(fixed.every((r) => r.changes.every((c) => c.type === "fixed"))).toBe(true);
    expect(filterReleases(list, undefined)).toBe(list);
  });

  it("lists only the types present, in the fixed order", () => {
    expect(presentTypes(list)).toEqual(["new", "improved", "fixed", "security"]);
    expect(CHANGE_TYPES[0]).toBe("new");
  });

  it("shows the newest few, or down to a focused version", () => {
    const all = stubsOf(list);
    expect(initialView(list, all, { initialCount: 2 })).toEqual({ releases: list.slice(0, 2), hasMore: true });
    expect(initialView(list, all, { initialCount: 2, focusVersion: "1.2.0" }).releases.map((r) => r.version)).toEqual(["1.5.0", "1.4.0", "1.3.0", "1.2.0"]);
    // 1.2.0 has no Fixed rows: the depth still reaches every Fixed release newer than it.
    const fixed = filterReleases(list, "fixed");
    expect(initialView(fixed, all, { initialCount: 1, focusVersion: "1.2.0" }).releases.map((r) => r.version)).toEqual(["1.5.0", "1.3.0"]);
    expect(initialView(list, all, { initialCount: 10 }).hasMore).toBe(false);
  });

  it("loads the next step after a version", () => {
    const at = (v: string) => stubsOf(list).find((r) => r.version === v)!;
    expect(olderThan(list, at("1.4.0"), 2)).toEqual({ releases: [list[2], list[3]], hasMore: true });
    expect(olderThan(list, at("1.2.0"), 2)).toEqual({ releases: [list[4]], hasMore: false });
    expect(olderThan(list, at("1.1.0"), 2)).toEqual({ releases: [], hasMore: false });
  });

  it("keeps paging when the cursor release is gone (unpublished, or a draft seen only in preview)", () => {
    const cursor = { version: list[1].version, releaseDate: list[1].releaseDate };
    const without = list.filter((r) => r.version !== cursor.version);
    expect(olderThan(without, cursor, 2)).toEqual({ releases: [list[2], list[3]], hasMore: true });
    // A draft-only release between two published ones: paging starts after its position.
    const draft = { version: "1.3.5", releaseDate: list[2].releaseDate };
    expect(olderThan(list, draft, 5).releases.map((r) => r.version)).toEqual(list.slice(2).map((r) => r.version));
  });

  it("builds paths, dates and descriptions", () => {
    expect(updatesPath()).toBe("/updates");
    expect(updatesPath("1.8.0", "fixed")).toBe("/updates/1.8.0?type=fixed");
    expect(formatReleaseDate("2026-12-13")).toBe("Dec 13, 2026");
    expect(releaseDescription(list[0])).toBe("new 0");
    expect(releaseDescription({ ...list[0], summary: "Sum" })).toBe("Sum");
  });
});

describe("UPD-01 CMS mapping", () => {
  const doc = (over: Partial<ReleaseDoc> = {}): ReleaseDoc =>
    ({
      id: 1,
      version: "1.8.0",
      releaseDate: "2026-12-13T12:00:00.000Z",
      releaseType: "minor",
      headline: "Password reset",
      changes: [{ type: "new", area: "account", text: "Reset by email", id: "a" }],
      updatedAt: "2026-12-14T00:00:00.000Z",
      createdAt: "2026-12-14T00:00:00.000Z",
      ...over,
    }) as ReleaseDoc;

  it("reads the release day in Manila time", () => {
    expect(toReleaseDay("2026-12-13T12:00:00.000Z")).toBe("2026-12-13");
    expect(toReleaseDay("2026-12-12T16:30:00.000Z")).toBe("2026-12-13");
    expect(toReleaseDay("2026-12-13")).toBe("2026-12-13");
    expect(toReleaseDay("not a date")).toBeUndefined();
    expect(toReleaseDay(null)).toBeUndefined();
  });

  it("maps a document and drops what can't render", () => {
    expect(toRelease(doc())).toMatchObject({ version: "1.8.0", releaseDate: "2026-12-13", headline: "Password reset" });
    expect(toRelease(doc({ version: "v1.8" }))).toBeUndefined();
    expect(toRelease(doc({ changes: [] }))).toBeUndefined();
    expect(toRelease(doc({ summary: "  " }))?.summary).toBeUndefined();
    expect(toReleaseChange({ type: "new", area: "tasks", text: "x", link: { url: "javascript:x", label: "Go" } })?.link).toBeUndefined();
    expect(toReleaseChange({ type: "new", area: "tasks", text: "x", link: { url: "/developer", label: "" } })?.link).toEqual({ url: "/developer", label: "Learn more" });
  });

  it("sorts mapped documents newest first", () => {
    const out = toReleases([doc({ version: "1.9.0", releaseDate: "2026-12-13T12:00:00.000Z" }), doc({ version: "1.10.0" }), doc({ version: "1.0.0", releaseDate: "2026-11-19T12:00:00.000Z" })]);
    expect(out.map((r) => r.version)).toEqual(["1.10.0", "1.9.0", "1.0.0"]);
  });

  it("round-trips the code history through a document", () => {
    for (const r of CODE_RELEASES) {
      const back = toRelease({ id: 1, updatedAt: "", createdAt: "", ...toReleaseDoc(r) } as unknown as ReleaseDoc);
      expect(back && { ...back, updatedAt: undefined }).toEqual({ ...r, updatedAt: undefined });
    }
  });

  it("falls back to code settings and clamps counts", () => {
    expect(toUpdatesSettings(undefined)).toEqual(CODE_UPDATES_SETTINGS);
    const s = toUpdatesSettings({ title: "Changelog", initialCount: 50, olderStep: 3, seo: { title: " ", description: "Desc" } });
    expect(s).toMatchObject({ title: "Changelog", initialCount: CODE_UPDATES_SETTINGS.initialCount, olderStep: 3, seo: { description: "Desc" } });
    expect(s.seo?.title).toBeUndefined();
  });

  it("adds Updates to the header after Pricing, once", () => {
    const nav = [
      { label: "Features", url: "/#features" },
      { label: "Pricing", url: "/pricing" },
      { label: "Developer", url: "/developer" },
    ];
    expect(withUpdatesLink(nav).map((l) => l.url)).toEqual(["/#features", "/pricing", "/updates", "/developer"]);
    expect(withUpdatesLink(withUpdatesLink(nav))).toHaveLength(4);
    expect(withUpdatesLink([{ label: "Home", url: "/" }]).at(-1)).toEqual(UPDATES_LINK);
  });
});

describe("UPD-01 revalidation", () => {
  afterEach(() => vi.restoreAllMocks());

  it("revalidates every tag a shared collection feeds", () => {
    const tag = vi.spyOn(cacheApi, "revalidateTag").mockImplementation(() => undefined);
    expect(revalidateCms([CMS_TAGS.developer, CMS_TAGS.releases], { doc: { _status: "published" } })).toBe(true);
    expect(tag.mock.calls.map((c) => c[0])).toEqual([CMS_TAGS.developer, CMS_TAGS.releases]);
  });
});
