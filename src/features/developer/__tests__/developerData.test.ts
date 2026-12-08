import { describe, expect, it, vi } from "vitest";
import { profileLayout } from "../content/layout";
import {
  caseStudyTiles,
  developerContent,
  fillRow,
  findProject,
  formatRange,
  getDeveloperData,
  hasCaseStudyBody,
  initials,
  listAnd,
  publishedProjectSlugs,
  resolveProfileTiles,
  siblingOf,
} from "../getDeveloperData";
import { copyEmail, pickActive } from "../spy";
import type { LaidOutTile } from "../types";
import { fakeContent, fakeProject } from "./fakeContent";

const kinds = (tiles: LaidOutTile[]) => tiles.map((t) => (t.kind === "project" ? `project:${t.slug}` : t.kind));

describe("DEV-01c: getDeveloperData", () => {
  it("filters drafts and keeps every list in its order", () => {
    const data = getDeveloperData(fakeContent());
    expect(data.projects.map((p) => p.slug)).toEqual(["first", "second"]);
    expect(data.experiences.map((e) => e.id)).toEqual(["new", "old"]);
    expect(data.learning.map((l) => l.label)).toEqual(["First", "Second"]);
    expect(data.skills.filter((s) => s.group === "frontend").map((s) => s.name)).toEqual(["Alpha CSS", "Beta"]);
  });

  it("does not change the source", () => {
    const source = fakeContent();
    const before = source.projects.map((p) => p.slug);
    getDeveloperData(source);
    expect(source.projects.map((p) => p.slug)).toEqual(before);
  });

  it("the real content publishes Get It Done then Stash It; the two drafts are hidden everywhere", () => {
    const data = getDeveloperData();
    expect(publishedProjectSlugs(data)).toEqual(["get-it-done", "stash-it"]);
    const drafts = developerContent.projects.filter((p) => p.status === "draft").map((p) => p.slug);
    expect(drafts).toEqual(["hardware-to-cloud", "ml-mobile"]);
    for (const slug of drafts) expect(findProject(data, slug)).toBeUndefined();
  });
});

describe("DEV-01c: the layout skips tiles with nothing to show (HC-Build §3)", () => {
  it("the real layout is HC-Build §3's order and spans, and every tile renders today", () => {
    expect(kinds(profileLayout)).toEqual(["hero", "status", "stack", "project:get-it-done", "experience", "toolbox", "education", "learning", "project:stash-it", "contact"]);
    expect(profileLayout.map((t) => t.layout.lg)).toEqual([7, 5, 5, 8, 4, 5, 3, 4, 8, 4]);
    expect(profileLayout.map((t) => t.layout.md)).toEqual([6, 3, 3, 6, 6, 3, 3, 6, 6, 6]);
    expect(resolveProfileTiles(profileLayout, getDeveloperData())).toHaveLength(10);
  });

  it("drops a closed status, a draft or unknown project and empty groups, keeping the order of the rest", () => {
    const content = fakeContent({ education: [], learning: [] });
    content.profile = { ...content.profile, availability: { ...content.profile.availability, open: false } };
    content.skills = content.skills.filter((s) => s.group !== "alsoWorkedWith");
    const layout: LaidOutTile[] = [
      { kind: "hero", layout: { lg: 7, md: 6 } },
      { kind: "status", layout: { lg: 5, md: 3 } },
      { kind: "project", slug: "hidden", layout: { lg: 8, md: 6 } },
      { kind: "project", slug: "nope", layout: { lg: 8, md: 6 } },
      { kind: "education", layout: { lg: 3, md: 3 } },
      { kind: "learning", layout: { lg: 4, md: 6 } },
      { kind: "project", slug: "first", layout: { lg: 8, md: 6 } },
      { kind: "contact", layout: { lg: 4, md: 6 } },
    ];
    expect(kinds(resolveProfileTiles(layout, getDeveloperData(content)))).toEqual(["hero", "project:first", "contact"]);
  });

  it("drops the stack, toolbox and experience tiles when their data is empty", () => {
    const data = getDeveloperData(fakeContent({ skills: [], experiences: [] }));
    const tiles = resolveProfileTiles(profileLayout, data);
    expect(kinds(tiles)).not.toContain("stack");
    expect(kinds(tiles)).not.toContain("toolbox");
    expect(kinds(tiles)).not.toContain("experience");
  });
});

describe("DEV-01c: case study layout (no holes)", () => {
  it("fillRow widens the last tile on each line", () => {
    expect(fillRow([8], 12)).toEqual([12]);
    expect(fillRow([8, 4], 12)).toEqual([8, 4]);
    expect(fillRow([5, 4, 3], 12)).toEqual([5, 4, 3]);
    expect(fillRow([5, 3], 12)).toEqual([5, 7]);
    expect(fillRow([8, 5], 12)).toEqual([12, 12]);
    expect(fillRow([6, 3, 3], 6)).toEqual([6, 3, 3]);
    expect(fillRow([6, 3], 6)).toEqual([6, 6]);
    expect(fillRow([], 12)).toEqual([]);
  });

  it("Stash It keeps the board's spans; without screenshots the Screens tile is absent", () => {
    const data = getDeveloperData();
    const tiles = caseStudyTiles(findProject(data, "stash-it")!, data);
    expect(tiles.map((t) => `${t.kind}:${t.lg}`)).toEqual(["header:8", "role:4", "built:7", "highlights:5", "stack:5", "team:4", "nextTime:3", "sibling:6", "contact:6"]);
  });

  it("Get It Done is the header, the Stack tile and the bottom row only (review decision 4)", () => {
    const data = getDeveloperData();
    const p = findProject(data, "get-it-done")!;
    expect(caseStudyTiles(p, data).map((t) => `${t.kind}:${t.lg}:${t.md}`)).toEqual(["header:12:6", "stack:12:6", "sibling:6:3", "contact:6:3"]);
    expect(hasCaseStudyBody(p)).toBe(false);
    expect(hasCaseStudyBody(findProject(data, "stash-it")!)).toBe(true);
  });

  it("with one published project the Get in touch tile spans 12", () => {
    const data = getDeveloperData(fakeContent({ projects: [fakeProject({ slug: "solo", order: 1 })] }));
    const tiles = caseStudyTiles(data.projects[0], data);
    expect(tiles.map((t) => `${t.kind}:${t.lg}:${t.md}`)).toEqual(["header:12:6", "contact:12:6"]);
  });

  it("the sibling is the previous published project, else the next; drafts never count", () => {
    const data = getDeveloperData(fakeContent());
    expect(siblingOf(data, "second")).toMatchObject({ direction: "previous", project: { slug: "first" } });
    expect(siblingOf(data, "first")).toMatchObject({ direction: "next", project: { slug: "second" } });
    expect(siblingOf(data, "hidden")).toBeUndefined();
  });
});

describe("DEV-01c: formatting", () => {
  it("shows experience as dates only", () => {
    expect(formatRange("2025-08", undefined, "now", "Remote")).toBe("Aug 2025 to now · Remote");
    expect(formatRange("2024-06", "2025-08", "now")).toBe("Jun 2024 to Aug 2025");
  });

  it("joins lists and makes initials", () => {
    expect(listAnd(["a", "b", "c"])).toBe("a, b and c");
    expect(listAnd(["a"])).toBe("a");
    expect(initials("Ada  Example")).toBe("AE");
  });
});

describe("DEV-01c: scroll spy and copy email", () => {
  it("marks the latest section past the threshold; a tie goes to the first in source order", () => {
    const at = (tops: [string, number][]) => tops.map(([spy, top]) => ({ spy, top }));
    expect(pickActive(at([["profile", 80], ["work", 700], ["exp", 700], ["contact", 1500]]), 300, false)).toBe("profile");
    expect(pickActive(at([["profile", -600], ["work", 100], ["exp", 100], ["work", 800], ["contact", 800]]), 300, false)).toBe("work");
    expect(pickActive(at([["profile", 400]]), 300, false)).toBe("profile");
    expect(pickActive(at([["profile", -900], ["work", -100], ["contact", 500]]), 300, true)).toBe("contact");
    expect(pickActive([], 300, false)).toBeUndefined();
  });

  it("copies to the clipboard, or opens mailto when it can't", async () => {
    const open = vi.fn();
    const write = vi.fn(async () => {});
    expect(await copyEmail("ada@example.com", write, open)).toBe("copied");
    expect(write).toHaveBeenCalledWith("ada@example.com");
    expect(open).not.toHaveBeenCalled();

    expect(await copyEmail("ada@example.com", async () => Promise.reject(new Error("denied")), open)).toBe("mailto");
    expect(open).toHaveBeenLastCalledWith("mailto:ada@example.com");
    expect(await copyEmail("ada@example.com", undefined, open)).toBe("mailto");
  });
});

describe("DEV-01c: content rules (HC-Build §5)", () => {
  const stash = developerContent.projects.find((p) => p.slug === "stash-it")!;
  const text = JSON.stringify(stash);

  it("Stash It says capstone and a group of university students, and never that it was released", () => {
    expect(text).toContain("capstone");
    expect(text).toContain("a group of university students");
    expect(text).not.toMatch(/released|app store|play store|in use/i);
    expect(stash.links).toBeUndefined();
  });

  it("Stash It's API is the teammate's, as outlined chips", () => {
    const api = stash.stack!.find((g) => g.group.startsWith("API"))!;
    expect(api.group).toBe("API · built by my teammate");
    expect(api.owner).toBe("teammate");
  });

  it("no year counts, no screenshots yet, no unconfirmed Jairosoft stack, no résumé", () => {
    expect(JSON.stringify(developerContent)).not.toMatch(/\d+\+?\s+years?/i);
    for (const p of developerContent.projects) expect(p.media).toBeUndefined();
    expect(developerContent.experiences.find((e) => e.id === "jairosoft")!.stack).toBeUndefined();
    expect(developerContent.profile.resume).toBeUndefined();
  });
});
