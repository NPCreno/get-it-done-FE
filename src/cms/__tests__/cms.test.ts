import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { CODE_DEVELOPER, CODE_HOME } from "../codeContent";
import { blobEnabled, cmsEnabled, isCmsRoute, isFirstUserPath, uploadsAllowed } from "../enabled";
import { describeCmsError, isConnectFailureLog } from "../errors";
import { CMS_UNAVAILABLE, logCmsFailure } from "../unavailable";
import { headingEmError, isSafeUrl, occurrences } from "../fields";
import { localMediaType, serveLocalMedia } from "../localMedia";
import { loadWithFallback } from "../load";
import { mediaSrc, toDeveloperContent, toMediaImage, toMediaRowImage, toProject, toTile } from "../map/developer";
import { addCaseStudyShots, CASE_STUDY_SHOTS, fillPortfolioMedia, MEDIA_SLUGS, type FillMediaApi, type LatestProject } from "../seed/fillMedia";
import { fillCaseStudyCopy, type FillCaseStudyApi, type LatestCaseStudy } from "../seed/fillCaseStudy";
import { attachPortfolioMedia, describePortfolioMedia, isUploadOf, masterFileName, portfolioShots, type PortfolioMediaApi, type PortfolioShot } from "../seed/portfolioMedia";
import { shotsDir } from "../portfolioMedia";
import { MEDIA_SIZES, MEDIA_UPLOAD_HINT } from "../collections/media";
import { isStaticSrc, validStaticSrc } from "../staticSrc";
import { toHomeBlocks, toHomeContent } from "../map/home";
import { handlePreview, handlePreviewExit } from "../preview";
import { previewUrl, safePreviewPath } from "../previewUrl";
import { cacheApi, revalidateCms, revalidateHooks, shouldRevalidate } from "../revalidate";
import { toDeveloperDocs, toHomeDocs, toMediaDoc } from "../seed/toDocs";
import { getDeveloperData, publishedProjectSlugs } from "@/features/developer/getDeveloperData";
import { homeBlocks } from "@/app/(frontend)/(marketing)/home.content";
import type { DevExperience, DevProject, DeveloperProfile as ProfileDoc, Footer, Header, Home, Media } from "@/payload-types";

/** CMS-01 (plan 62 §5). Everything here is pure: no Next, no Payload, no database. */

const SECRET = "x".repeat(32);

type MediaRow = NonNullable<NonNullable<DevProject["media"]>["images"]>[number];

describe("cmsEnabled(): on only with a database URL and a 32+ character secret", () => {
  it("both set = on", () => expect(cmsEnabled({ DATABASE_URI_CMS: "postgres://h/db", PAYLOAD_SECRET: SECRET })).toBe(true));
  it("a short secret means off", () => expect(cmsEnabled({ DATABASE_URI_CMS: "postgres://h/db", PAYLOAD_SECRET: "x".repeat(31) })).toBe(false));
  it("a missing or blank database URL means off", () => {
    expect(cmsEnabled({ PAYLOAD_SECRET: SECRET })).toBe(false);
    expect(cmsEnabled({ DATABASE_URI_CMS: "  ", PAYLOAD_SECRET: SECRET })).toBe(false);
  });
  it("nothing set (a Vercel preview build) means off", () => expect(cmsEnabled({})).toBe(false));
  it("blob storage only with its token", () => {
    expect(blobEnabled({})).toBe(false);
    expect(blobEnabled({ BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_x" })).toBe(true);
    // Uploads: Blob anywhere, a local disk anywhere but Vercel.
    expect(uploadsAllowed({})).toBe(true);
    expect(uploadsAllowed({ VERCEL: "1" })).toBe(false);
    expect(uploadsAllowed({ VERCEL: "1", BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_x" })).toBe(true);
  });
});

describe("CMS routes", () => {
  it.each(["/admin", "/admin/", "/admin/globals/home", "/cms-api", "/cms-api/users", "/cms-preview", "/cms-preview/exit", "/cms-media/a.webp"])("%s is a CMS route", (p) =>
    expect(isCmsRoute(p)).toBe(true)
  );
  it.each(["/administrator", "/cms", "/api/auth/login", "/developer", "/"])("%s is not", (p) => expect(isCmsRoute(p)).toBe(false));
  it("the first-user paths", () => {
    expect(isFirstUserPath("/admin/create-first-user")).toBe(true);
    expect(isFirstUserPath("/admin/create-first-user/")).toBe(true);
    expect(isFirstUserPath("/cms-api/cms-users/first-register")).toBe(true);
    expect(isFirstUserPath("/admin/login")).toBe(false);
  });
});

describe("field rules", () => {
  it("headingEm must occur in the heading exactly once", () => {
    expect(occurrences("a b a", "a")).toBe(2);
    expect(headingEmError("Finish the day feeling good about it.", "good")).toBeNull();
    expect(headingEmError("Finish the day feeling good about it.", "great")).toMatch(/exactly once/);
    expect(headingEmError("good, good", "good")).toMatch(/exactly once/);
    expect(headingEmError("heading", "")).toMatch(/required/);
    for (const b of homeBlocks) expect(headingEmError(b.heading, b.headingEm), b.blockType).toBeNull();
  });
  it("links are site paths or http(s) URLs only", () => {
    for (const ok of ["/signup", "/#f", "https://github.com/x", "http://localhost:3000/"]) expect(isSafeUrl(ok), ok).toBe(true);
    for (const bad of ["//evil.test", "/\\evil.test", "javascript:alert(1)", "data:text/html,x", "mailto:a@b.c", "", null]) expect(isSafeUrl(bad), String(bad)).toBe(false);
  });
});

// ---- Mappers ----

const home = (layout: unknown[], seo: Home["seo"] = {}): Home => ({ id: 1, layout: layout as Home["layout"], seo, _status: "published" });
const header: Header = {
  id: 1,
  nav: [{ label: "Features", url: "/#f" }],
  primaryCta: { label: "Go", url: "/signup" },
  secondaryCta: { label: "Demo", url: "/demo" },
  menuNote: "Note",
};
const footer: Footer = { id: 1, tagline: "Tag", columns: [{ heading: "Product", links: [{ label: "Log in", url: "/login" }] }], company: "Co" };

describe("toHomeContent: made-up Payload docs → the exact HomeBlock[] / header / footer shapes", () => {
  it("maps every block type and drops Payload's own keys (id, blockName)", () => {
    const { blocks } = toHomeContent({
      home: home([
        { id: "a", blockName: null, blockType: "hero", eyebrow: "E", heading: "H good", headingEm: "good", body: "B", primaryCta: { label: "P", url: "/signup" }, secondaryCta: { label: "S", url: "/demo" }, note: "N", preview: "todaysWins" },
        { id: "b", blockType: "featureSplit", anchor: "f", eyebrow: "E", heading: "H", headingEm: "H", body: "B", visual: "dayWrap", reverse: false },
        { id: "c", blockType: "habitShowcase", eyebrow: "E", heading: "H", headingEm: "H", body: "B", visual: "monthCalendar", reverse: true, stats: [{ id: "s", value: "87", label: "done" }] },
        { id: "d", blockType: "featureIndex", heading: "H", headingEm: "H", items: [{ id: "i", title: "T", body: "B" }] },
        { id: "e", blockType: "steps", anchor: null, heading: "H", headingEm: "H", items: [{ title: "T", body: "B" }] },
        { id: "f", blockType: "ctaBand", heading: "H", headingEm: "H", body: "B", primaryCta: { label: "P", url: "/signup" }, secondaryCta: { label: "S", url: "/demo" } },
      ]),
      header,
      footer,
    });
    expect(blocks).toEqual([
      { blockType: "hero", eyebrow: "E", heading: "H good", headingEm: "good", body: "B", primaryCta: { label: "P", url: "/signup" }, secondaryCta: { label: "S", url: "/demo" }, note: "N", preview: "todaysWins" },
      { blockType: "featureSplit", anchor: "f", eyebrow: "E", heading: "H", headingEm: "H", body: "B", visual: "dayWrap", reverse: false },
      { blockType: "habitShowcase", eyebrow: "E", heading: "H", headingEm: "H", body: "B", visual: "monthCalendar", reverse: true, stats: [{ value: "87", label: "done" }] },
      { blockType: "featureIndex", heading: "H", headingEm: "H", items: [{ title: "T", body: "B" }] },
      { blockType: "steps", heading: "H", headingEm: "H", items: [{ title: "T", body: "B" }] },
      { blockType: "ctaBand", heading: "H", headingEm: "H", body: "B", primaryCta: { label: "P", url: "/signup" }, secondaryCta: { label: "S", url: "/demo" } },
    ]);
    expect("anchor" in blocks[4]).toBe(false);
  });

  it("drops unknown blocks with one warning", () => {
    const warn = vi.fn();
    const blocks = toHomeBlocks(
      [{ blockType: "pricingTable" }, { blockType: "ctaBand", heading: "H", headingEm: "H", body: "B", primaryCta: {}, secondaryCta: {} }, { blockType: "video" }] as never,
      warn
    );
    expect(blocks.map((b) => b.blockType)).toEqual(["ctaBand"]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("pricingTable, video");
  });

  it("maps the header, footer and SEO text; an empty SEO group is absent", () => {
    const c = toHomeContent({ home: home([], { title: "T", description: null }), header, footer });
    expect(c.header).toEqual({ nav: [{ label: "Features", url: "/#f" }], primaryCta: { label: "Go", url: "/signup" }, secondaryCta: { label: "Demo", url: "/demo" }, menuNote: "Note" });
    expect(c.footer).toEqual({ tagline: "Tag", columns: [{ heading: "Product", links: [{ label: "Log in", url: "/login" }] }], company: "Co" });
    expect(c.seo).toEqual({ title: "T" });
    expect(toHomeContent({ home: home([], { title: null, description: "" }), header, footer }).seo).toBeUndefined();
  });
});

const media = (over: Partial<Media> = {}): Media => ({
  id: 7,
  alt: "Today screen",
  caption: "Today",
  url: "/cms-api/media/file/today.png",
  filename: "today.png",
  width: 2000,
  height: 1250,
  updatedAt: "",
  createdAt: "",
  sizes: { w1280: { url: "/cms-api/media/file/today-1280x800.webp", filename: "today-1280x800.webp", width: 1280, height: 800 } },
  ...over,
});

const projectDoc = (over: Partial<DevProject> = {}): DevProject =>
  ({
    id: 1,
    slug: "p",
    title: "P",
    fileName: "p.md",
    featured: false,
    order: 1,
    context: "c",
    role: "r",
    label: "L",
    labelShort: "Ls",
    summary: "S",
    summaryShort: "Ss",
    caseLabel: null,
    lede: null,
    facts: [],
    frontmatter: null,
    media: { kind: null, images: [] },
    tags: [{ label: "React", primary: true }],
    links: { live: null, repoFrontend: null, repoBackend: null },
    roles: [],
    built: [],
    highlights: [],
    stack: [],
    team: { body: null, evidence: null },
    nextTime: [],
    _status: "published",
    updatedAt: "",
    createdAt: "",
    ...over,
  }) as DevProject;

describe("toDeveloperContent: made-up Payload docs → DeveloperContent", () => {
  it("a project: *Short fields carry through; empty groups and lists stay absent", () => {
    expect(toProject(projectDoc())).toEqual({
      slug: "p",
      fileName: "p.md",
      title: "P",
      status: "published",
      featured: false,
      order: 1,
      context: "c",
      role: "r",
      label: "L",
      labelShort: "Ls",
      summary: "S",
      summaryShort: "Ss",
      tags: [{ label: "React", primary: true }],
    });
  });

  it("drafts map to status 'draft' and getDeveloperData drops them; draft mode shows them", () => {
    const docs = [projectDoc({ slug: "a", order: 2 }), projectDoc({ slug: "b", order: 1, _status: "draft" })];
    const { content } = toDeveloperContent(CMS_PROFILE, docs, []);
    expect(content.projects.map((p) => p.status)).toEqual(["published", "draft"]);
    expect(publishedProjectSlugs(getDeveloperData(content))).toEqual(["a"]);
    const preview = toDeveloperContent(CMS_PROFILE, docs, [], { preview: true }).content;
    expect(publishedProjectSlugs(getDeveloperData(preview))).toEqual(["b", "a"]);
  });

  it("lists of { value } rows become string lists; team, links and stack map", () => {
    const p = toProject(
      projectDoc({
        facts: [{ value: "Capstone" }],
        nextTime: [{ value: "Tests" }],
        links: { live: "https://x.test", repoFrontend: null, repoBackend: null },
        stack: [{ group: "App", items: [{ value: "React" }, { value: "Expo" }], note: null, owner: "teammate" }],
        team: { body: "Two of us", evidence: null },
        roles: [{ who: "Me", did: "UI" }],
      })
    );
    expect(p.facts).toEqual(["Capstone"]);
    expect(p.nextTime).toEqual(["Tests"]);
    expect(p.links).toEqual({ live: "https://x.test" });
    expect(p.stack).toEqual([{ group: "App", items: ["React", "Expo"], owner: "teammate" }]);
    expect(p.team).toEqual({ body: "Two of us" });
    expect(p.roles).toEqual([{ who: "Me", did: "UI" }]);
  });

  it("media: DEV-03 serves the original upload (never w1280), alt and caption from the media doc; local files go through /cms-media", () => {
    expect(toMediaImage(media())).toEqual({ src: "/cms-media/today.png", alt: "Today screen", caption: "Today", width: 2000, height: 1250 });
    expect(toMediaImage(media({ sizes: {} }))).toEqual(toMediaImage(media()));
    expect(toMediaImage(media({ width: null }))).toBeUndefined();
    const blob = "https://abc.public.blob.vercel-storage.com/today.png";
    expect(toMediaImage(media({ url: blob, sizes: {}, caption: null }))).toEqual({ src: blob, alt: "Today screen", width: 2000, height: 1250 });
    expect(toMediaImage(7)).toBeUndefined();
    expect(toMediaImage(media({ alt: "" }))).toBeUndefined();
    expect(mediaSrc("http://insecure.test/a.png", "a.png")).toBe("/cms-media/a.png");
    const p = toProject(projectDoc({ media: { kind: "phones", images: [{ image: media() }, { image: 9 }] } }));
    expect(p.media).toEqual({ kind: "phones", images: [toMediaImage(media())] });
    expect(toProject(projectDoc({ media: { kind: "screen", images: [] } })).media).toBeUndefined();
  });

  it("layout rows → LaidOutTile; a project tile without a slug is dropped", () => {
    expect(toTile({ kind: "stack", group: "frontend", lg: 5, md: 3, tone: "peach" })).toEqual({ kind: "stack", group: "frontend", layout: { lg: 5, md: 3, tone: "peach" } });
    expect(toTile({ kind: "project", slug: "p", lg: 8, md: 6, rows: 2 })).toEqual({ kind: "project", slug: "p", layout: { lg: 8, md: 6, rows: 2 } });
    expect(toTile({ kind: "project", slug: null, lg: 8, md: 6 })).toBeNull();
    expect(toTile({ kind: "contact", lg: 4, md: 6, tone: "navy", rows: null })).toEqual({ kind: "contact", layout: { lg: 4, md: 6, tone: "navy" } });
  });

  it("profile *Short fields and experiences map", () => {
    const { content } = toDeveloperContent(CMS_PROFILE, [], [EXPERIENCE]);
    expect(content.profile.summaryShort).toBe("Short summary");
    expect(content.profile.locationShort).toBe("PH");
    expect(content.profile.availability).toEqual({ open: true, label: "Open", labelShort: "Open short" });
    expect(content.profile.resume).toBeUndefined();
    expect(content.skills).toEqual([{ name: "Tailwind CSS", nameShort: "Tailwind", group: "frontend", order: 1 }]);
    expect(content.experiences).toEqual([{ id: "webee", title: "Frontend Developer", company: "Webee", location: "Remote", start: "2025-08", highlights: ["Features"], order: 1 }]);
  });
});

const CMS_PROFILE = {
  id: 1,
  name: "N",
  handle: "h",
  role: "R",
  headline: "H",
  summary: "S",
  summaryShort: "Short summary",
  location: "L",
  locationShort: "PH",
  timezone: "GMT+8",
  availability: { open: true, label: "Open", labelShort: "Open short", note: null },
  workingSince: 2024,
  email: "a@b.test",
  socials: [],
  resume: { url: null },
  photo: null,
  skills: [{ name: "Tailwind CSS", nameShort: "Tailwind", omitShort: false, group: "frontend", order: 1 }],
  education: [],
  learning: [],
  layout: [{ kind: "hero", lg: 7, md: 6, rows: 2 }],
} as ProfileDoc;

const EXPERIENCE = {
  id: 3,
  key: "webee",
  title: "Frontend Developer",
  company: "Webee",
  type: null,
  location: "Remote",
  start: "2025-08",
  end: null,
  highlights: [{ value: "Features" }],
  stack: [],
  order: 1,
  updatedAt: "",
  createdAt: "",
} as DevExperience;

// ---- Seed round trip ----

/** What Payload hands back: the stored data plus its ids (strip-free on our side). */
const withIds = <T extends object>(data: T) => ({ id: 1, updatedAt: "", createdAt: "", ...data });

describe("seed: code content → Payload docs → mappers gives the original content", () => {
  it("homepage", () => {
    const docs = toHomeDocs(CODE_HOME);
    expect(toHomeContent({ home: withIds(docs.home) as Home, header: withIds(docs.header) as Header, footer: withIds(docs.footer) as Footer })).toEqual(CODE_HOME);
  });

  it("portfolio: profile, projects (drafts stay drafts), experiences and the Bento layout", () => {
    const docs = toDeveloperDocs(CODE_DEVELOPER);
    const back = toDeveloperContent(
      withIds(docs.profile) as ProfileDoc,
      docs.projects.map((p) => withIds(p) as DevProject),
      docs.experiences.map((e) => withIds(e) as DevExperience)
    );
    expect(back).toEqual(CODE_DEVELOPER);
  });

  it("the seed carries media as staticSrc rows (no upload) and keeps each project's status", () => {
    const docs = toDeveloperDocs(CODE_DEVELOPER);
    const withMedia = docs.projects.filter((p) => p.media);
    expect(withMedia.map((p) => p.slug)).toEqual([...MEDIA_SLUGS]);
    for (const p of withMedia) {
      for (const row of p.media!.images!) {
        expect(row.image).toBeUndefined();
        expect(isStaticSrc(row.staticSrc)).toBe(true);
      }
    }
    expect(docs.projects.map((p) => p._status)).toEqual(CODE_DEVELOPER.content.projects.map((p) => p.status));
  });
});

// ---- DEV-02 (plan 63 §4): static screenshots ----

describe("DEV-02: media rows (upload or staticSrc)", () => {
  const row = (over: Partial<MediaRow> = {}): MediaRow => ({
    image: null,
    staticSrc: "/developer/get-it-done/cover.webp",
    alt: "Today screen",
    caption: "Today",
    width: 1600,
    height: 1000,
    kind: "screen",
    caseOnly: false,
    ...over,
  });

  it("staticSrc: the row's path, alt, caption, size and kind", () => {
    expect(toMediaRowImage(row())).toEqual({ src: "/developer/get-it-done/cover.webp", alt: "Today screen", caption: "Today", width: 1600, height: 1000, kind: "screen" });
    expect(toMediaRowImage(row({ kind: null, caption: null, caseOnly: true }))).toEqual({
      src: "/developer/get-it-done/cover.webp",
      alt: "Today screen",
      width: 1600,
      height: 1000,
      caseOnly: true,
    });
  });

  it("an upload wins over staticSrc; the row's alt and caption override the media doc's", () => {
    expect(toMediaRowImage(row({ image: media(), alt: null, caption: null }))).toEqual({ ...toMediaImage(media()), kind: "screen" });
    expect(toMediaRowImage(row({ image: media(), alt: "Mine", caption: "Mine too" }))).toMatchObject({ src: "/cms-media/today.png", width: 2000, alt: "Mine", caption: "Mine too" });
  });

  it("neither an upload nor a usable static file: the row is dropped", () => {
    expect(toMediaRowImage(row({ staticSrc: null }))).toBeUndefined();
    expect(toMediaRowImage(row({ alt: "" }))).toBeUndefined();
    expect(toMediaRowImage(row({ width: null }))).toBeUndefined();
    expect(toMediaRowImage(row({ image: 7, staticSrc: null }))).toBeUndefined();
    // Only `/developer/` images: no other origin, no traversal, no query, no other folder.
    for (const bad of ["https://evil.test/x.webp", "/developer/../x.webp", "/developer/x.webp?a=1", "/media/x.webp", "/developer/x.svg", "//evil.test/developer/x.webp"]) {
      expect(toMediaRowImage(row({ staticSrc: bad }))).toBeUndefined();
      expect(validStaticSrc(bad)).not.toBe(true);
    }
    expect(validStaticSrc("")).toBe(true);
    expect(validStaticSrc("/developer/stash-it/budgets.webp")).toBe(true);
  });

  it("toProject keeps the usable rows in order", () => {
    const p = toProject(projectDoc({ media: { kind: "phones", images: [row({ kind: null }), row({ staticSrc: null }), row({ kind: null, caseOnly: true, staticSrc: "/developer/stash-it/b.webp" })] } }));
    expect(p.media?.images.map((i) => i.src)).toEqual(["/developer/get-it-done/cover.webp", "/developer/stash-it/b.webp"]);
  });
});

describe("DEV-02: the fill migration (only empty media, idempotent)", () => {
  type Stored = LatestProject & { slug: string };
  const db = (docs: Stored[]) => {
    const updates: { id: LatestProject["id"]; draft: boolean }[] = [];
    const api: FillMediaApi = {
      findLatest: async (slug) => docs.find((d) => d.slug === slug),
      update: async (id, data, { draft }) => {
        updates.push({ id, draft });
        Object.assign(docs.find((d) => d.id === id)!, data);
      },
    };
    return { api, updates, docs };
  };

  it("fills empty media from the code content, then a second run changes nothing", async () => {
    const { api, updates, docs } = db([
      { id: 1, slug: "get-it-done", _status: "published", media: { kind: null, images: [] } },
      { id: 2, slug: "stash-it", _status: "published" },
    ]);
    expect(await fillPortfolioMedia(api, CODE_DEVELOPER)).toEqual(["get-it-done", "stash-it"]);
    expect(updates).toEqual([
      { id: 1, draft: false },
      { id: 2, draft: false },
    ]);
    expect(docs[0].media).toEqual(toMediaDoc(CODE_DEVELOPER.content.projects.find((p) => p.slug === "get-it-done")!.media));
    expect(await fillPortfolioMedia(api, CODE_DEVELOPER)).toEqual([]);
    expect(updates).toHaveLength(2);
  });

  it("never replaces an editor's images; a newer draft gets the images as a draft only; a missing project is skipped", async () => {
    const editors = { kind: "screen" as const, images: [{ image: 5 }] };
    const { api, updates, docs } = db([
      { id: 1, slug: "get-it-done", _status: "published", media: editors },
      { id: 2, slug: "stash-it", _status: "draft", media: undefined },
    ]);
    expect(await fillPortfolioMedia(api, CODE_DEVELOPER)).toEqual(["stash-it"]);
    expect(docs[0].media).toBe(editors);
    expect(updates).toEqual([{ id: 2, draft: true }]);
    expect(await fillPortfolioMedia(db([]).api, CODE_DEVELOPER)).toEqual([]);
  });
});

describe("DEV-03: cms:portfolio-media (HD masters into Media, idempotent, drafts respected)", () => {
  type Stored = LatestProject & { slug: string };
  const mediaOf = (slug: string) => CODE_DEVELOPER.content.projects.find((p) => p.slug === slug)!.media!;
  const shotsOf = (slug: string) => mediaOf(slug).images;
  /** A fake CMS: projects seeded from the code content (staticSrc rows, as the seed and the fill migration leave them). */
  const cms = (over: Partial<Record<string, Partial<Stored>>> = {}, masters?: Set<string>) => {
    const docs: Stored[] = MEDIA_SLUGS.map((slug, i) => ({ id: i + 1, slug, _status: "published", media: toMediaDoc(mediaOf(slug)) as Stored["media"], ...over[slug] }));
    const media = new Map<string, number>();
    const calls = { uploads: [] as PortfolioShot[], updates: [] as { id: LatestProject["id"]; draft: boolean }[] };
    const api: PortfolioMediaApi = {
      findLatest: async (slug) => docs.find((d) => d.slug === slug),
      findMedia: async (filename) => media.get(filename),
      hasMaster: (filename) => (masters ? masters.has(filename) : true),
      upload: async (shot) => {
        calls.uploads.push(shot);
        const id = 100 + media.size;
        media.set(shot.filename, id);
        return id;
      },
      update: async (id, data, { draft }) => {
        calls.updates.push({ id, draft });
        Object.assign(docs.find((d) => d.id === id)!, data);
      },
    };
    return { api, docs, media, calls };
  };

  it("the master file names are the capture script's: <project>-<shot>.png, one per code-content shot", () => {
    expect(masterFileName("/developer/get-it-done/cover.webp")).toBe("get-it-done-cover.png");
    expect(masterFileName("/developer/stash-it/budgets.webp")).toBe("stash-it-budgets.png");
    const shots = portfolioShots(CODE_DEVELOPER);
    expect(shots).toHaveLength(17);
    expect(new Set(shots.map((s) => s.filename)).size).toBe(17);
    // The capture script's rule: `get-it-done/cover.webp` → `get-it-done-cover.png`.
    for (const s of shots) expect(s.filename).toBe(`${s.staticSrc.replace(/^\/developer\//, "").replace(".webp", "").replace("/", "-")}.png`);
    expect(shots.find((s) => s.filename === "get-it-done-cover.png")).toMatchObject({ caption: "Today", width: 2880, height: 1800 });
  });

  it("uploads each master once, links every row (the upload wins, staticSrc stays), then a second run changes nothing", async () => {
    const { api, docs, calls } = cms();
    const first = await attachPortfolioMedia(api, CODE_DEVELOPER);
    expect(first.uploaded).toHaveLength(17);
    expect(first.linked).toEqual([
      { slug: "get-it-done", rows: 13, draft: false },
      { slug: "stash-it", rows: 4, draft: false },
    ]);
    expect(calls.updates).toEqual([
      { id: 1, draft: false },
      { id: 2, draft: false },
    ]);
    const rows = docs[0].media!.images!;
    expect(rows.every((r) => typeof r.image === "number")).toBe(true);
    expect(rows[0]).toMatchObject({ staticSrc: "/developer/get-it-done/cover.webp", alt: shotsOf("get-it-done")[0].alt, width: 2880, height: 1800 });
    expect(calls.uploads[0]).toMatchObject({ filename: "get-it-done-cover.png", alt: shotsOf("get-it-done")[0].alt, caption: "Today" });

    const second = await attachPortfolioMedia(api, CODE_DEVELOPER);
    expect(second).toEqual({ uploaded: [], reused: [], missing: [], linked: [], kept: 17 });
    expect(calls.uploads).toHaveLength(17);
    expect(calls.updates).toHaveLength(2);
  });

  it("reuses an earlier upload by filename (a run that stopped halfway) and never uploads it twice", async () => {
    const { api, media, calls } = cms();
    media.set("get-it-done-cover.png", 55);
    const r = await attachPortfolioMedia(api, CODE_DEVELOPER);
    expect(r.reused).toEqual(["get-it-done-cover.png"]);
    expect(calls.uploads.map((u) => u.filename)).not.toContain("get-it-done-cover.png");
    expect(r.uploaded).toHaveLength(16);
  });

  it("never overwrites a row that has an upload; a newer draft gets the change as a draft only", async () => {
    const editors = toMediaDoc(mediaOf("get-it-done"))!;
    editors.images![0] = { ...editors.images![0], image: 7 };
    const { api, docs, calls } = cms({ "get-it-done": { media: editors as Stored["media"] }, "stash-it": { _status: "draft" } });
    const r = await attachPortfolioMedia(api, CODE_DEVELOPER);
    expect(docs[0].media!.images![0].image).toBe(7);
    expect(r.kept).toBe(1);
    expect(r.linked).toEqual([
      { slug: "get-it-done", rows: 12, draft: false },
      { slug: "stash-it", rows: 4, draft: true },
    ]);
    expect(calls.updates).toEqual([
      { id: 1, draft: false },
      { id: 2, draft: true },
    ]);
    expect(calls.uploads.map((u) => u.filename)).not.toContain("get-it-done-cover.png");
  });

  it("a missing master or an editor's own static row is left alone; a missing or empty project is skipped", async () => {
    const own = { kind: "phones" as const, images: [{ staticSrc: "/developer/stash-it/mine.webp", alt: "Mine", width: 9, height: 19 }] };
    const { api, docs, calls } = cms({ "stash-it": { media: own as Stored["media"] } }, new Set(["get-it-done-cover.png"]));
    const r = await attachPortfolioMedia(api, CODE_DEVELOPER);
    expect(r.uploaded).toEqual(["get-it-done-cover.png"]);
    expect(r.missing).toHaveLength(12);
    expect(r.linked).toEqual([{ slug: "get-it-done", rows: 1, draft: false }]);
    expect(docs[1].media).toBe(own);
    expect(docs[0].media!.images!.filter((i) => i.image).length).toBe(1);
    expect(calls.updates).toHaveLength(1);
    const empty = cms({ "get-it-done": { media: { kind: null, images: [] } } });
    empty.docs.pop();
    expect((await attachPortfolioMedia(empty.api, CODE_DEVELOPER)).linked).toEqual([]);
  });

  it("prints counts and file names only", async () => {
    const { api } = cms({ "stash-it": { _status: "draft" } });
    const lines = describePortfolioMedia(await attachPortfolioMedia(api, CODE_DEVELOPER));
    expect(lines[0]).toMatch(/^uploaded 17: get-it-done-cover\.png, /);
    expect(lines.at(-1)).toBe("linked 17 rows (get-it-done 13, stash-it 4 (draft)); 0 already had an upload");
    expect(lines.join("\n")).not.toMatch(/postgres|secret|token|https?:/i);
  });

  it("an earlier upload is found under Payload's -N rename (the name was taken in the DB or the local media/ folder)", () => {
    expect(isUploadOf("get-it-done-cover.png", "get-it-done-cover.png")).toBe(true);
    expect(isUploadOf("get-it-done-cover.png", "get-it-done-cover-1.png")).toBe(true);
    expect(isUploadOf("get-it-done-cover.png", "get-it-done-cover-12.png")).toBe(true);
    for (const other of ["get-it-done-cover-1280x800.webp", "get-it-done-cover-x.png", "my-get-it-done-cover.png", "get-it-done-cover.webp", "", null]) {
      expect(isUploadOf("get-it-done-cover.png", other)).toBe(false);
    }
    // `home-light` is not `home`'s rename, and `-1` of another master never matches.
    expect(isUploadOf("get-it-done-home.png", "get-it-done-home-light.png")).toBe(false);
    expect(isUploadOf("stash-it-budgets.png", "stash-it-finances-1.png")).toBe(false);
  });

  it("reads the masters from ../design/portfolio-shots unless PORTFOLIO_SHOTS_DIR is set", () => {
    expect(shotsDir({}, "/repo/fe").replace(/\\/g, "/")).toMatch(/\/repo\/design\/portfolio-shots$/);
    expect(shotsDir({ PORTFOLIO_SHOTS_DIR: "/shots" }, "/repo/fe").replace(/\\/g, "/")).toMatch(/\/shots$/);
  });

  it("Media keeps its sizes (w640 is the admin thumbnail) and tells editors the HD minimum", () => {
    expect(MEDIA_SIZES).toContain(640);
    expect(MEDIA_UPLOAD_HINT).toMatch(/2880 px.*1170 px/);
  });
});

// ---- Loaders ----

describe("loadWithFallback: the site never depends on the CMS", () => {
  const fallback = { from: "code" };
  const cms = { from: "cms" };

  it("CMS off: the code content, the CMS is never called, nothing logged", async () => {
    const fetch = vi.fn(async () => cms);
    const log = vi.fn();
    expect(await loadWithFallback({ label: "home", enabled: false, fetch, fallback, log })).toBe(fallback);
    expect(fetch).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("success: the CMS content", async () => {
    expect(await loadWithFallback({ label: "home", enabled: true, fetch: async () => cms, fallback, log: vi.fn() })).toBe(cms);
  });

  it("an error: the code content and one log line with no connection details", async () => {
    const log = vi.fn();
    const err = Object.assign(new Error('connect ECONNREFUSED postgres://cms_owner:hunter2@db.example:5432/getitdone_cms'), { code: "ECONNREFUSED" });
    expect(await loadWithFallback({ label: "home", enabled: true, fetch: async () => Promise.reject(err), fallback, log })).toBe(fallback);
    expect(log).toHaveBeenCalledTimes(1);
    const line = log.mock.calls[0][0] as string;
    expect(line).toBe("[cms] home: Error (ECONNREFUSED); serving the code content");
    expect(line).not.toMatch(/postgres|hunter2|db\.example|5432/);
  });

  it("a timeout: the code content after the limit", async () => {
    vi.useFakeTimers();
    try {
      const log = vi.fn();
      const pending = loadWithFallback({ label: "developer", enabled: true, fetch: () => new Promise(() => {}), fallback, log, timeoutMs: 3000, keepAlive: vi.fn() });
      await vi.advanceTimersByTimeAsync(2999);
      expect(log).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(await pending).toBe(fallback);
      expect(log).toHaveBeenCalledWith("[cms] developer: timed out after 3000 ms; serving the code content");
    } finally {
      vi.useRealTimers();
    }
  });

  it("OPS-10: a timed-out read keeps running after the response and notes when it finishes", async () => {
    vi.useFakeTimers();
    try {
      const log = vi.fn();
      const note = vi.fn();
      const keepAlive = vi.fn();
      let finish!: (v: typeof cms) => void;
      let clock = 0;
      const pending = loadWithFallback({
        label: "home",
        enabled: true,
        fetch: () => new Promise<typeof cms>((resolve) => (finish = resolve)),
        fallback,
        log,
        note,
        keepAlive,
        now: () => clock,
        timeoutMs: 3000,
      });
      clock = 3000;
      await vi.advanceTimersByTimeAsync(3000);
      expect(await pending).toBe(fallback);
      expect(keepAlive).toHaveBeenCalledTimes(1);
      clock = 7400;
      finish(cms);
      await keepAlive.mock.calls[0][0];
      expect(note).toHaveBeenCalledWith("[cms] home: finished after 7400 ms, past the timeout");
      expect(log).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("OPS-10: a timed-out read that fails later logs one more line, without connection details", async () => {
    vi.useFakeTimers();
    try {
      const log = vi.fn();
      const keepAlive = vi.fn();
      let fail!: (err: unknown) => void;
      const pending = loadWithFallback({
        label: "updates",
        enabled: true,
        fetch: () => new Promise<typeof cms>((_, reject) => (fail = reject)),
        fallback,
        log,
        note: vi.fn(),
        keepAlive,
        timeoutMs: 3000,
      });
      await vi.advanceTimersByTimeAsync(3000);
      expect(await pending).toBe(fallback);
      fail(Object.assign(new Error("duplicate key at postgres://u:p@db.example/getitdone_cms"), { code: "23505" }));
      await keepAlive.mock.calls[0][0];
      expect(log).toHaveBeenCalledTimes(2);
      expect(log.mock.calls[1][0]).toBe("[cms] updates: Error (23505) after the timeout");
    } finally {
      vi.useRealTimers();
    }
  });

  it("OPS-10: an error before the limit keeps nothing alive; a synchronous throw takes the error path", async () => {
    const keepAlive = vi.fn();
    const log = vi.fn();
    const fetch = () => {
      throw Object.assign(new Error("boom"), { code: "ECONNREFUSED" });
    };
    expect(await loadWithFallback({ label: "home", enabled: true, fetch, fallback, log, keepAlive })).toBe(fallback);
    expect(keepAlive).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("[cms] home: Error (ECONNREFUSED); serving the code content");
  });

  it("OPS-10: functions run in Singapore (sin1), next to the Neon CMS database and the Render backend", () => {
    const vercel = JSON.parse(readFileSync(path.resolve(process.cwd(), "vercel.json"), "utf8")) as { regions?: string[] };
    expect(vercel.regions).toEqual(["sin1"]);
  });

  it("a failed Payload start is described without its message; a wrapped driver code is kept", () => {
    const init = Object.assign(new Error("Error: cannot connect to Postgres: connect ECONNREFUSED 10.0.0.5:5432"), { payloadInitError: true });
    expect(describeCmsError(init)).toBe("Error (Payload could not start)");
    expect(describeCmsError(new Error("x", { cause: { code: "ECONNREFUSED" } }))).toBe("Error (ECONNREFUSED)");
  });

  it("only Payload's connect-failure log line is dropped", () => {
    expect(isConnectFailureLog([{ err: {}, msg: "Error: cannot connect to Postgres. Details: connect ECONNREFUSED 10.0.0.5:5432" }])).toBe(true);
    expect(isConnectFailureLog(["Error: cannot connect to Postgres"])).toBe(true);
    expect(isConnectFailureLog([{ msg: "Migrating: 20261208_173240_initial" }])).toBe(false);
    expect(isConnectFailureLog([{ err: new Error("boom") }, "Something else failed"])).toBe(false);
    expect(isConnectFailureLog([null, 3])).toBe(false);
  });

  it("logCmsFailure writes one safe line", () => {
    const log = vi.fn();
    logCmsFailure("api", Object.assign(new Error("postgres://u:p@db.example:5432/x"), { payloadInitError: true }), log);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toBe("[cms] api: Error (Payload could not start)");
    expect(CMS_UNAVAILABLE).not.toMatch(/postgres|5432/);
  });

  it("describeCmsError never repeats a driver's message", () => {
    expect(describeCmsError(new TypeError("password authentication failed for user cms_owner"))).toBe("TypeError");
    expect(describeCmsError({ code: "not a code: postgres://x" })).toBe("object");
  });
});

// ---- Revalidation ----

describe("revalidate hooks: only when published content changed", () => {
  it("publishing revalidates; a draft save or autosave does not", () => {
    expect(shouldRevalidate({ doc: { _status: "published" }, req: { query: {} } })).toBe(true);
    expect(shouldRevalidate({ doc: { _status: "draft" }, previousDoc: { _status: "draft" }, req: { query: { draft: "true" } } })).toBe(false);
    expect(shouldRevalidate({ doc: { _status: "draft" }, previousDoc: { _status: "published" }, req: { query: { draft: "true" } } })).toBe(false);
    expect(shouldRevalidate({ doc: { _status: "draft" }, previousDoc: { _status: "published" }, req: { query: { autosave: "true", draft: "true" } } })).toBe(false);
  });
  it("unpublishing revalidates; a never-published draft does not", () => {
    expect(shouldRevalidate({ doc: { _status: "draft" }, previousDoc: { _status: "published" }, req: { query: {} } })).toBe(true);
    expect(shouldRevalidate({ doc: { _status: "draft" }, previousDoc: { _status: "draft" }, req: { query: {} } })).toBe(false);
  });
  it("a document without drafts always revalidates; the seed (disableRevalidate) never does", () => {
    expect(shouldRevalidate({ doc: {}, req: { query: {} } })).toBe(true);
    expect(shouldRevalidate({ doc: { _status: "published" }, context: { disableRevalidate: true } })).toBe(false);
  });

  it("calls revalidateTag on publish (and the sitemap for projects), not on a draft save", () => {
    const tag = vi.spyOn(cacheApi, "revalidateTag").mockImplementation(() => undefined);
    const path = vi.spyOn(cacheApi, "revalidatePath").mockImplementation(() => undefined);
    try {
      const hooks = revalidateHooks("cms:developer", { sitemap: true });
      hooks.afterChange[0]({ doc: { _status: "draft" }, req: { query: { draft: "true" } } });
      expect(tag).not.toHaveBeenCalled();
      hooks.afterChange[0]({ doc: { _status: "published" }, req: { query: {} } });
      expect(tag).toHaveBeenCalledWith("cms:developer");
      expect(path).toHaveBeenCalledWith("/sitemap.xml");
      tag.mockClear();
      revalidateHooks("cms:home").afterDelete[0]({ doc: { _status: "published" } });
      expect(tag).toHaveBeenCalledWith("cms:home");
    } finally {
      tag.mockRestore();
      path.mockRestore();
    }
  });

  it("outside a Next request (a CLI script) a failing revalidate is ignored", () => {
    const tag = vi.spyOn(cacheApi, "revalidateTag").mockImplementation(() => {
      throw new Error("static generation store missing");
    });
    try {
      expect(revalidateCms("cms:home", { doc: { _status: "published" } })).toBe(true);
    } finally {
      tag.mockRestore();
    }
  });
});

// ---- Preview ----

describe("/cms-preview", () => {
  const req = (q: string) => new Request(`https://site.test/cms-preview${q}`);
  const deps = (editor: boolean) => ({ enabled: true, authenticate: vi.fn(async () => editor), enableDraftMode: vi.fn(async () => {}) });

  it("401 without an editor session; draft mode stays off", async () => {
    const d = deps(false);
    const res = await handlePreview(req("?path=/"), d);
    expect(res.status).toBe(401);
    expect(d.enableDraftMode).not.toHaveBeenCalled();
  });

  it("an editor: draft mode on and a redirect to the path", async () => {
    const d = deps(true);
    const res = await handlePreview(req(`?path=${encodeURIComponent("/developer/projects/stash-it")}`), d);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/developer/projects/stash-it");
    expect(d.enableDraftMode).toHaveBeenCalledOnce();
  });

  it.each(["//evil.test", "https://evil.test/", "/\\evil.test", "javascript:alert(1)", "evil", "", "/%0d%0aSet-Cookie:x", "/a b"])("rejects path %j before checking anything", async (path) => {
    const d = deps(true);
    const res = await handlePreview(req(`?path=${encodeURIComponent(path)}`), d);
    if (path === "/%0d%0aSet-Cookie:x") {
      // Encoded CR/LF stays percent-encoded in a path; it can't split the Location header.
      expect(res.headers.get("location") ?? "").not.toMatch(/[\r\n]/);
      return;
    }
    expect(res.status).toBe(400);
    expect(d.enableDraftMode).not.toHaveBeenCalled();
  });

  it("CMS off: 404; a failing session check is a 401", async () => {
    expect((await handlePreview(req("?path=/"), { ...deps(true), enabled: false })).status).toBe(404);
    const throwing = { enabled: true, authenticate: async () => Promise.reject(new Error("db down")), enableDraftMode: vi.fn(async () => {}) };
    expect((await handlePreview(req("?path=/"), throwing)).status).toBe(401);
  });

  it("exit turns draft mode off and returns to a safe path only", async () => {
    const disableDraftMode = vi.fn(async () => {});
    const res = await handlePreviewExit(req(`/exit?path=${encodeURIComponent("//evil.test")}`), { enabled: true, disableDraftMode });
    expect(disableDraftMode).toHaveBeenCalledOnce();
    expect(res.headers.get("location")).toBe("/");
  });

  it("safePreviewPath and previewUrl", () => {
    expect(safePreviewPath("/developer?x=1#y")).toBe("/developer?x=1#y");
    expect(safePreviewPath("/../admin")).toBe("/admin");
    expect(previewUrl("/developer/projects/a b", "https://site.test")).toBe("https://site.test/cms-preview?path=%2Fdeveloper%2Fprojects%2Fa%20b");
  });
});

// ---- Local media ----

describe("/cms-media (local uploads only)", () => {
  it("serves only a plain image file name", () => {
    expect(localMediaType("today-1280x800.webp")).toBe("image/webp");
    for (const bad of ["../.env.local", "..%2F.env", ".env", "a/b.png", "a\\b.png", "x.svg", "x.html", "x..png"]) expect(localMediaType(bad), bad).toBeNull();
  });
  it("404 when off (Blob in use, or the CMS off) or when the file is missing", async () => {
    expect((await serveLocalMedia("a.png", { enabled: false })).status).toBe(404);
    expect((await serveLocalMedia("missing-file.png", { enabled: true, dir: "/nonexistent-dir" })).status).toBe(404);
  });
});

describe("DEV-04: the case study copy migration (only empty built and highlights, idempotent)", () => {
  type Stored = LatestCaseStudy & { slug: string };
  const db = (docs: Stored[]) => {
    const updates: { id: LatestCaseStudy["id"]; draft: boolean }[] = [];
    const api: FillCaseStudyApi = {
      findLatest: async (slug) => docs.find((d) => d.slug === slug),
      update: async (id, data, { draft }) => {
        updates.push({ id, draft });
        Object.assign(docs.find((d) => d.id === id)!, data);
      },
    };
    return { api, updates, docs };
  };
  const code = CODE_DEVELOPER.content.projects.find((p) => p.slug === "get-it-done")!;

  it("fills Get It Done's empty built and highlights from the code content, then a second run changes nothing", async () => {
    const { api, updates, docs } = db([{ id: 1, slug: "get-it-done", _status: "published", built: [], highlights: null }]);
    expect(await fillCaseStudyCopy(api, CODE_DEVELOPER)).toBe(true);
    expect(updates).toEqual([{ id: 1, draft: false }]);
    expect(docs[0].built).toEqual(code.built);
    expect(docs[0].highlights).toEqual(code.highlights);
    expect(await fillCaseStudyCopy(api, CODE_DEVELOPER)).toBe(false);
    expect(updates).toHaveLength(1);
  });

  it("never replaces an editor's copy; a newer draft gets the copy as a draft only; a missing project is skipped", async () => {
    const editors = [{ title: "Mine.", body: "Editor's words." }];
    const kept = db([{ id: 1, slug: "get-it-done", _status: "published", built: editors }]);
    expect(await fillCaseStudyCopy(kept.api, CODE_DEVELOPER)).toBe(false);
    expect(kept.docs[0].built).toBe(editors);
    const draft = db([{ id: 2, slug: "get-it-done", _status: "draft" }]);
    expect(await fillCaseStudyCopy(draft.api, CODE_DEVELOPER)).toBe(true);
    expect(draft.updates).toEqual([{ id: 2, draft: true }]);
    expect(await fillCaseStudyCopy(db([]).api, CODE_DEVELOPER)).toBe(false);
  });
});

describe("DEV-07: the case study shots migration (adds the v1.9.x rows, keeps every row, idempotent)", () => {
  type Stored = LatestProject & { slug: string };
  const db = (docs: Stored[]) => {
    const updates: { id: LatestProject["id"]; draft: boolean }[] = [];
    const api: FillMediaApi = {
      findLatest: async (slug) => docs.find((d) => d.slug === slug),
      update: async (id, data, { draft }) => {
        updates.push({ id, draft });
        Object.assign(docs.find((d) => d.id === id)!, data);
      },
    };
    return { api, updates, docs };
  };
  const code = toMediaDoc(CODE_DEVELOPER.content.projects.find((p) => p.slug === "get-it-done")!.media)!;
  const old = code.images!.filter((r) => !(CASE_STUDY_SHOTS as readonly string[]).includes(r.staticSrc!));

  it("adds the four rows where the code content has them, then a second run changes nothing", async () => {
    const editorRow = { ...old[0], image: 7, alt: "Editor's alt", id: "row-1" };
    const { api, updates, docs } = db([{ id: 1, slug: "get-it-done", _status: "published", media: { kind: "screen", images: [editorRow, ...old.slice(1)] } }]);
    expect(await addCaseStudyShots(api, CODE_DEVELOPER)).toEqual([...CASE_STUDY_SHOTS]);
    expect(updates).toEqual([{ id: 1, draft: false }]);
    expect(docs[0].media?.images?.map((r) => r.staticSrc)).toEqual(code.images!.map((r) => r.staticSrc));
    expect(docs[0].media?.images?.[0]).toBe(editorRow);
    expect(await addCaseStudyShots(api, CODE_DEVELOPER)).toEqual([]);
    expect(updates).toHaveLength(1);
  });

  it("appends when the row before is gone; a newer draft gets them as a draft; empty media and a missing project are skipped", async () => {
    const draft = db([{ id: 2, slug: "get-it-done", _status: "draft", media: { kind: "screen", images: [old[0]] } }]);
    expect(await addCaseStudyShots(draft.api, CODE_DEVELOPER)).toHaveLength(4);
    expect(draft.updates).toEqual([{ id: 2, draft: true }]);
    expect(draft.docs[0].media?.images?.slice(1).map((r) => r.staticSrc)).toEqual([...CASE_STUDY_SHOTS]);
    expect(await addCaseStudyShots(db([{ id: 3, slug: "get-it-done", _status: "published", media: { kind: null, images: [] } }]).api, CODE_DEVELOPER)).toEqual([]);
    expect(await addCaseStudyShots(db([]).api, CODE_DEVELOPER)).toEqual([]);
  });
});
