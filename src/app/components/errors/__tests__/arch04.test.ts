import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ERROR_COPY, errorReference, pageNameFor, shellWide } from "../errorCopy";
import RouteError, { RouteMessage } from "../RouteError";
import { WidgetFallback } from "../WidgetBoundary";

const APP = path.resolve(__dirname, "../../..");
const FRONTEND = path.join(APP, "(frontend)");
const read = (p: string) => readFileSync(p, "utf8");
/** renderToStaticMarkup escapes apostrophes. */
const esc = (t: string) => t.replace(/'/g, "&#x27;");

describe("ARCH-04 helpers", () => {
  it("names the shell page for a path, and falls back to 'This page'", () => {
    expect(pageNameFor("/dashboard")).toBe("Today");
    expect(pageNameFor("/projects/abc-123")).toBe("Projects");
    expect(pageNameFor("/projects?tab=finished")).toBe("Projects");
    expect(pageNameFor("/month")).toBe("My month");
    expect(pageNameFor("/profileSettings")).toBe("Settings");
    expect(pageNameFor("/projectsX")).toBe("This page");
    expect(pageNameFor(null)).toBe("This page");
  });

  it("shows a server digest only when it is a short word string", () => {
    expect(errorReference(Object.assign(new Error("x"), { digest: "123456789" }))).toBe("123456789");
    expect(errorReference(new Error("no digest"))).toBeNull();
    expect(errorReference("thrown string")).toBeNull();
    expect(errorReference(null)).toBeNull();
    expect(errorReference({ digest: "<script>" })).toBeNull();
    expect(errorReference({ digest: "a".repeat(65) })).toBeNull();
  });

  it("makes the shell wide only on Today in Bulletin mode", () => {
    expect(shellWide("/dashboard", "bulletin")).toBe(true);
    expect(shellWide("/dashboard", "legacy")).toBe(false);
    expect(shellWide("/dashboard", null)).toBe(false);
    expect(shellWide("/projects", "bulletin")).toBe(false);
  });
});

describe("ARCH-04 fallbacks", () => {
  it("route error: heading, page name, retry and home link, no error message text", () => {
    const html = renderToStaticMarkup(
      createElement(RouteError, {
        error: Object.assign(new Error("secret internals"), { digest: "abc123" }),
        retry: () => {},
        place: "app",
        pageName: "Projects",
        homeHref: "/dashboard",
        homeLabel: ERROR_COPY.home,
      })
    );
    expect(html).toContain(ERROR_COPY.title);
    expect(html).toContain(esc(ERROR_COPY.appBody("Projects")));
    expect(html).toContain(ERROR_COPY.retry);
    expect(html).toContain('href="/dashboard"');
    expect(html).toContain(ERROR_COPY.reference("abc123"));
    expect(html).not.toContain("secret internals");
    // In the shell, AppShell owns <main>.
    expect(html.startsWith("<div")).toBe(true);
  });

  it("full-page message is the page's main landmark with a focusable heading", () => {
    const html = renderToStaticMarkup(
      createElement(RouteMessage, { place: "page", icon: "missing", title: ERROR_COPY.notFoundTitle, body: ERROR_COPY.notFoundBody })
    );
    expect(html.startsWith("<main")).toBe(true);
    expect(html).toMatch(/<h1[^>]*tabindex="-1"/);
  });

  it("widget fallback names the widget and offers a retry", () => {
    const html = renderToStaticMarkup(createElement(WidgetFallback, { name: "Completion trend", onRetry: () => {} }));
    expect(html).toContain(esc(ERROR_COPY.widget("Completion trend")));
    expect(html).toContain(ERROR_COPY.retry);
    expect(html).toContain("h-full");
  });
});

describe("ARCH-04 file conventions", () => {
  it("every main segment has its boundary files", () => {
    for (const f of [
      "global-error.tsx",
      "global-not-found.tsx",
      "(frontend)/error.tsx",
      "(frontend)/not-found.tsx",
      "(frontend)/(routes)/layout.tsx",
      "(frontend)/(routes)/error.tsx",
      "(frontend)/(routes)/loading.tsx",
      "(frontend)/(marketing)/error.tsx",
      "(frontend)/(marketing)/not-found.tsx",
    ]) {
      expect(existsSync(path.join(APP, f)), f).toBe(true);
    }
  });

  it("error files are client components that use Next 16's retry", () => {
    for (const f of ["global-error.tsx", "(frontend)/error.tsx", "(frontend)/(routes)/error.tsx", "(frontend)/(marketing)/error.tsx"]) {
      const src = read(path.join(APP, f));
      expect(src.startsWith('"use client"'), f).toBe(true);
      expect(src, f).toContain("retry");
    }
  });

  it("signed-in pages leave the shell to the segment layout", () => {
    for (const page of ["dashboard", "month", "notifications", "profileSettings", "projects", "projects/[id]"]) {
      const src = read(path.join(FRONTEND, "(routes)", page, "page.tsx"));
      expect(src, page).not.toContain("MainLayout");
    }
    // PERF-01: the server layout prefetches, and its client shell mounts MainLayout.
    expect(read(path.join(FRONTEND, "(routes)", "layout.tsx"))).toContain("<SignedInShell");
    expect(read(path.join(FRONTEND, "(routes)", "SignedInShell.tsx"))).toContain("<MainLayout");
  });

  it("global-not-found is switched on", () => {
    expect(read(path.resolve(APP, "../../next.config.mjs"))).toMatch(/globalNotFound:\s*true/);
  });
});
