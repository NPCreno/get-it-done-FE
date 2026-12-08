import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CaseStudy } from "../components/bento/CaseStudy";
import { PhoneShot, ScreenShot } from "../components/bento/PhoneShot";
import { ProfileView } from "../components/bento/ProfileView";
import { ProjectTile } from "../components/bento/ProjectTile";
import { profileLayout } from "../content/layout";
import { getDeveloperData } from "../getDeveloperData";
import type { MediaImage } from "../types";
import { fakeContent, fakeProject } from "./fakeContent";

const html = (el: ReactElement) => renderToStaticMarkup(el);
const count = (s: string, needle: string | RegExp) => (typeof needle === "string" ? s.split(needle).length - 1 : (s.match(needle) ?? []).length);

const phone = (name: string): MediaImage => ({ src: `/developer/test/${name}.webp`, alt: `Test ${name} screen`, caption: name, width: 1080, height: 2340 });

describe("DEV-01c: media components (plan 60 decision 6: ready for images, none shipped)", () => {
  it("PhoneShot renders a sized image with alt text and a visible caption", () => {
    const out = html(createElement(PhoneShot, { image: phone("Budgets"), size: "case" }));
    expect(out).toContain("<figure");
    expect(out).toContain('alt="Test Budgets screen"');
    expect(out).toContain('width="1080"');
    expect(out).toContain('height="2340"');
    expect(out).toContain("<figcaption");
    expect(out).toContain("Budgets</figcaption>");
  });

  it("PhoneShot and ScreenShot render nothing without an image", () => {
    expect(html(createElement(PhoneShot, { size: "tile" }))).toBe("");
    expect(html(createElement(ScreenShot, {}))).toBe("");
  });

  it("a phones project tile shows up to three phones; a screen tile shows its cover", () => {
    const p = fakeProject({ slug: "p", order: 1, media: { kind: "phones", images: ["a", "b", "c", "d"].map(phone) } });
    const out = html(createElement(ProjectTile, { project: p, layout: { lg: 8, md: 6 }, index: 0 }));
    expect(count(out, "<img")).toBe(3);
    expect(out).not.toContain("<figcaption");

    const s = fakeProject({ slug: "s", order: 1, featured: true, media: { kind: "screen", images: [{ src: "/developer/test/cover.webp", alt: "Cover", width: 1600, height: 1000 }] } });
    const cover = html(createElement(ProjectTile, { project: s, layout: { lg: 8, md: 6 }, index: 0 }));
    expect(count(cover, "<img")).toBe(1);
    expect(cover).toContain('alt="Cover"');
  });

  it("a project without media is text only: no image and no placeholder box", () => {
    const out = html(createElement(ProjectTile, { project: fakeProject({ slug: "t", order: 1 }), layout: { lg: 8, md: 6 }, index: 0 }));
    expect(out).not.toContain("<img");
    expect(out).not.toContain("b-project-phones");
    expect(out).not.toContain("b-project-screen");
    expect(out).not.toContain("[");
  });
});

describe("DEV-01c: the profile view", () => {
  const data = getDeveloperData(fakeContent());
  /** The real layout, pointed at the made-up projects. */
  const layout = profileLayout.map((t) => (t.kind === "project" ? { ...t, slug: t.slug === "get-it-done" ? "first" : "second" } : t));
  const out = html(createElement(ProfileView, { data, layout }));

  it("has one h1 (the headline), and the tiles in layout order with no CSS order", () => {
    expect(count(out, "<h1")).toBe(1);
    expect(out).toContain("Ada builds test fixtures.</h1>");
    const ids = [...out.matchAll(/data-spy="(\w+)"/g)].map((m) => m[1]);
    expect(ids).toEqual(["profile", "work", "exp", "work", "contact"]);
    expect(out).not.toMatch(/order\s*:/);
  });

  it("the pill nav is a labelled nav; Profile links to #profile and is marked on load", () => {
    expect(out).toContain('<nav aria-label="Page"');
    expect(out).toMatch(/href="#profile"[^>]*aria-current="true"/);
    for (const id of ["work", "exp", "contact"]) expect(out).toContain(`href="#${id}"`);
    expect(count(out, 'id="work"')).toBe(1);
  });

  it("renders the mobile board's short text beside the long text, toggled by CSS (review decision 2)", () => {
    expect(out).toContain('<span class="b-wide-only">Testville, Nowhere · GMT+0</span><span class="b-narrow-only">Testville, NW · GMT+0</span>');
    expect(out).toContain('<span class="b-wide-only">Open to test roles</span><span class="b-narrow-only">Open to tests</span>');
    expect(out).toContain('<span class="b-wide-only">Alpha CSS</span><span class="b-narrow-only">Alpha</span>');
    expect(out).toContain('<span class="b-wide-only">Vitest, extra</span><span class="b-narrow-only">Vitest</span>');
    expect(out).toContain("Also worked with <span class=\"b-wide-only\">cloud services and robots</span><span class=\"b-narrow-only\">cloud and robots</span>.");
    expect(out).toContain('<span class="b-wide-only">Example University · 2019</span><span class="b-narrow-only">Ex. Univ. · 2019</span>');
  });

  it("the email is a mailto and a copy button with a polite live region; no résumé button without a résumé", () => {
    expect(out).toContain('href="mailto:ada@example.com"');
    expect(out).toContain('aria-label="Copy email"');
    expect(out).toMatch(/role="status" aria-live="polite"/);
    expect(out).not.toContain("Résumé");
    const withResume = getDeveloperData(fakeContent());
    withResume.profile = { ...withResume.profile, resume: { url: "https://example.com/cv.pdf" } };
    expect(html(createElement(ProfileView, { data: withResume, layout }))).toContain("Résumé");
  });

  it("experience is dates only; the draft project is nowhere", () => {
    expect(out).toContain("Mar 2021 to now · Remote");
    expect(out).toContain("Jan 2020 to Feb 2021");
    expect(out).not.toContain("Project hidden");
  });

  it("only a project with a case-study body links to it", () => {
    expect(out).toContain('href="/developer/projects/second"');
    expect(out).not.toContain('href="/developer/projects/first"');
  });
});

describe("DEV-01c: the case study", () => {
  const data = getDeveloperData(fakeContent());

  it("the project name is the one h1; backticks render as code; the bottom row links back and to mailto", () => {
    const out = html(createElement(CaseStudy, { project: data.projects[1], data }));
    expect(count(out, "<h1")).toBe(1);
    expect(out).toContain("Project second</h1>");
    expect(out).toContain("<code>code()</code>");
    expect(out).toContain('href="/developer/projects/first"');
    expect(out).toContain("← Project first");
    expect(out).toContain('href="mailto:ada@example.com"');
    expect(out).toContain('href="/developer"');
  });

  it("absent tiles render nothing (no role, screens, team or next-time tile without data)", () => {
    const out = html(createElement(CaseStudy, { project: data.projects[0], data }));
    for (const cls of ["b-case-role", "b-case-screens", "b-case-built", "b-case-team", "b-case-next"]) expect(out).not.toContain(cls);
    expect(out).toContain("Project second →");
  });
});

describe("DEV-01c: scoped look (HC-Spec §1)", () => {
  const css = readFileSync(join(__dirname, "../bento.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

  it("every rule is scoped to the portfolio's classes, and nothing reads the app's theme tokens", () => {
    const selectors = css
      .match(/[^{};]+\{/g)!
      .map((s) => s.slice(0, -1).trim())
      .filter((s) => !s.startsWith("@") && !/^(from|to|\d+%)$/.test(s));
    expect(selectors.length).toBeGreaterThan(100);
    for (const sel of selectors) for (const part of sel.split(",")) expect(part.trim()).toMatch(/^(\.bento-root|\.b-|:where\(\.bento-root\))/);
    expect(css).not.toMatch(/var\(--(?!b-)/);
    expect(css).not.toMatch(/data-theme|data-mode/);
  });

  it("reduced motion turns off the hover lift, and the load fade only runs without it", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\.b-tile \{\s*animation: b-fade-up/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?transform: none/);
  });
});
