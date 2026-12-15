import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/projects/12" }));
vi.mock("@/hooks/useAppearance", () => ({ useAppearance: () => ({ theme: "calm", mode: "light", isDark: false }) }));

import AppShell from "../AppShell";
import { SHELL_CLASSES, SHELL_NAV, bellLabel, countLabelFor, shellLayoutAt } from "../shellNav";

/** R1 the board 07 shell: breakpoints, nav labels and the active item, the bell's label, the sheet. */
const render = (props: Partial<Parameters<typeof AppShell>[0]> = {}) =>
  renderToStaticMarkup(h(AppShell, { user: { name: "Rence Divina", email: "rence@example.test" }, counts: { notifications: 3 }, children: h("p", null, "page"), ...props }));

describe("R1 shell (board 07)", () => {
  it("nav labels are Today, Projects, My month (RD-5), Notifications, Settings; routes are unchanged", () => {
    expect(SHELL_NAV.map((n) => [n.label, n.href])).toEqual([
      ["Today", "/dashboard"],
      ["Projects", "/projects"],
      ["My month", "/month"],
      ["Notifications", "/notifications"],
      ["Settings", "/profileSettings"],
    ]);
  });

  it("breakpoints: sheet below 768, 76 px rail from 768, 248 px sidebar from 1200", () => {
    expect(shellLayoutAt(375)).toBe("sheet");
    expect(shellLayoutAt(767)).toBe("sheet");
    expect(shellLayoutAt(768)).toBe("rail");
    expect(shellLayoutAt(1199)).toBe("rail");
    expect(shellLayoutAt(1200)).toBe("sidebar");
    expect(SHELL_CLASSES.sidebar).toContain("hidden md:flex w-[76px]");
    expect(SHELL_CLASSES.sidebar).toContain("desk:w-[248px]");
  });

  it("top bar 64 px, raised, bottom border; content max 1040 px with 24/16, 32 and 40/48 px padding", () => {
    expect(SHELL_CLASSES.topBar).toContain("min-h-16");
    expect(SHELL_CLASSES.topBar).toContain("bg-surface-raised");
    expect(SHELL_CLASSES.topBar).toContain("border-b border-border");
    expect(SHELL_CLASSES.wrap).toContain("max-w-[1040px]");
    expect(SHELL_CLASSES.content).toBe("px-4 pb-12 pt-6 md:p-8 desk:px-12 desk:py-10");
  });

  it("FEAT-16f: the wide content column (Bulletin) has no max width", () => {
    expect(SHELL_CLASSES.wrapWide).not.toContain("max-w");
    expect(SHELL_CLASSES.wrapWide).toContain("w-full");
  });

  it("marks the active route's item (a page under /projects is Projects)", () => {
    const html = render();
    const current = [...html.matchAll(/<a [^>]*aria-current="page"[^>]*href="([^"]+)"|<a [^>]*href="([^"]+)"[^>]*aria-current="page"/g)].map((m) => m[1] ?? m[2]);
    expect(current).toEqual(["/projects"]);
  });

  it("the bell's name carries the unread count", () => {
    expect(bellLabel(3)).toBe("Notifications, 3 unread");
    expect(bellLabel(0)).toBe("Notifications");
    expect(bellLabel(150)).toBe("Notifications, more than 99 unread");
    expect(render()).toContain('aria-label="Notifications, 3 unread"');
    expect(countLabelFor("notifications", 3)).toBe("3 unread");
  });

  it("rail labels are visually hidden but stay the links' names; the count is a dot there", () => {
    const html = render();
    expect(html).toContain('<span class="sr-only desk:not-sr-only">Today</span>');
    expect(html).toMatch(/size-2\.5 rounded-full bg-accent desk:hidden/);
  });

  it("the account menu is the avatar; the menu button opens the sheet", () => {
    const html = render();
    expect(html).toContain('aria-label="Account menu"');
    expect(html).toContain(">RD<");
    expect(html).toMatch(/aria-label="Open menu" aria-expanded="false" aria-controls="shell-menu"/);
  });

  it("reserved slots and the placeholder footer render nothing", () => {
    const html = render();
    expect(html).not.toMatch(/Reserved|Ctrl K|Pro plan|Shop|\[Year\]|\[Legal|<footer/);
  });

  it("the sheet is a Radix dialog (focus trap, Esc, focus back to the opener) and focuses its close button", () => {
    const src = readFileSync(join(process.cwd(), "src/app/components/ui/overlay.tsx"), "utf8");
    expect(src).toContain('from "@/app/components/shadcn/dialog"');
    expect(src).not.toMatch(/addEventListener\(["']keydown/);
    expect(readFileSync(join(process.cwd(), "src/app/components/shell/AppShell.tsx"), "utf8")).toContain('initialFocus="close"');
  });

  it("/demo is drawn in the shell, with only Today and no protected links", () => {
    const src = readFileSync(join(process.cwd(), "src/app/(frontend)/demo/DemoLayout.tsx"), "utf8");
    expect(src).toContain("<AppShell");
    expect(src).toContain('navKeys={["today"]}');
    expect(src).toContain('navHrefs={{ today: "/demo" }}');
    const html = render({ user: null, navKeys: ["today"], navHrefs: { today: "/demo" }, pathname: "/demo", logoHref: "/demo", topBarActions: h("span", null, "x") });
    expect(html).not.toMatch(/href="\/(dashboard|projects|notifications|profileSettings)"/);
  });
});
