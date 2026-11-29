import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button, buttonVariants } from "../button";
import { TextField, controlClasses } from "../field";
import { Avatar, Badge, DailySegments, InlineAlert, ProgressBar, initialsOf } from "../display";
import { NavItem, Switch, Tabs, isActivePath } from "../controls";
import { TOAST_REGION_CLASSES, ToastView, toastMotionClasses } from "../toast";

/** R1 kit (board 02): variants, states and accessibility, rendered to static markup in node. */
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

describe("Button", () => {
  it("has the four board variants on role tokens", () => {
    expect(buttonVariants({ variant: "primary" })).toContain("bg-accent-fill text-on-accent");
    expect(buttonVariants({ variant: "secondary" })).toContain("border-border-strong");
    expect(buttonVariants({ variant: "ghost" })).toContain("bg-transparent");
    expect(buttonVariants({ variant: "destructive" })).toContain("bg-error text-on-error");
  });

  it("sizes: lg 52, md 44, sm 36 with a 44 px hit area, icon 44", () => {
    expect(buttonVariants({ size: "lg" })).toContain("min-h-[52px]");
    expect(buttonVariants({ size: "md" })).toContain("min-h-11");
    const sm = buttonVariants({ size: "sm" });
    expect(sm).toContain("min-h-9");
    expect(sm).toContain("before:-inset-y-1"); // 36 + 2 × 4 = 44
    expect(buttonVariants({ size: "icon" })).toContain("size-11");
  });

  it("focus ring is 2 px focus-ring at offset 2; disabled is 45 %; radius is the control radius", () => {
    const c = buttonVariants({});
    expect(c).toContain("focus-visible:outline-2");
    expect(c).toContain("focus-visible:outline-offset-2");
    expect(c).toContain("focus-visible:outline-focus-ring");
    expect(c).toContain("disabled:opacity-45");
    expect(c).toContain("rounded-control");
  });

  it("the rendered class keeps an outline STYLE (tailwind-merge v3 drops a bare `outline` as a width)", () => {
    const out = html(h(Button, { className: "outline-2" }, "x"));
    expect(out).toContain("focus-visible:[outline-style:solid]");
    expect(html(h(TextField, { id: "o", label: "Email" }))).toContain("focus-visible:[outline-style:solid]");
  });

  it("is a type=button by default", () => {
    expect(html(h(Button, null, "Add task"))).toContain('type="button"');
  });
});

describe("Input", () => {
  it("is 44 px with a border-strong outline; the error state is a 2 px error border", () => {
    expect(controlClasses()).toContain("min-h-[var(--h-field)]");
    expect(controlClasses()).toContain("border-border-strong");
    expect(controlClasses(true)).toContain("border-2 border-error");
  });

  it("labels the field and describes it with the hint; the error hint has an icon and aria-invalid", () => {
    const out = html(h(TextField, { id: "e", label: "Email", error: "Add the full address, like name@example.com." }));
    expect(out).toContain('<label for="e"');
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain('aria-describedby="e-hint"');
    expect(out).toContain('id="e-hint"');
    expect(out).toContain("<svg");
    expect(out).toContain("text-error");
  });

  it("success hint is green with a tick", () => {
    const out = html(h(TextField, { id: "p", label: "Password", success: "Long enough. You're set." }));
    expect(out).toContain("text-success");
    expect(out).not.toContain("aria-invalid");
  });
});

describe("display pieces", () => {
  it("inline alert: error is an alert, success a status", () => {
    expect(html(h(InlineAlert, { tone: "error", children: "x" }))).toContain('role="alert"');
    expect(html(h(InlineAlert, { tone: "success", children: "x" }))).toContain('role="status"');
  });

  it("the overdue badge is neutral with a clock: never red", () => {
    const out = html(h(Badge, { tone: "overdue", children: "Was due Tue" }));
    expect(out).toContain("bg-surface-sunken text-secondary");
    expect(out).not.toMatch(/error|danger|red/);
    expect(out).toContain("<svg");
  });

  it("avatar initials", () => {
    expect(initialsOf("Rence Divina")).toBe("RD");
    expect(initialsOf("rence")).toBe("RE");
    expect(initialsOf("  ")).toBe("?");
    expect(html(h(Avatar, { name: "Rence Divina" }))).toContain("bg-accent-subtle");
  });

  it("progress bar exposes its value; the daily segments draw one per task and are hidden", () => {
    const bar = html(h(ProgressBar, { value: 58.4, label: "Website refresh progress" }));
    expect(bar).toContain('role="progressbar"');
    expect(bar).toContain('aria-valuenow="58"');
    const segs = html(h(DailySegments, { done: 4, total: 5 }));
    expect(segs).toContain('aria-hidden="true"');
    expect(segs.match(/bg-completed/g)).toHaveLength(4);
    expect(segs.match(/bg-border/g)).toHaveLength(1);
  });
});

describe("controls", () => {
  it("tabs: only the selected tab is in the tab order", () => {
    const out = html(h(Tabs, { label: "Status", value: "b", onValueChange: () => {}, items: [{ value: "a", label: "Active" }, { value: "b", label: "Finished" }] }));
    expect(out).toContain('role="tablist"');
    expect(out).toMatch(/aria-selected="true" tabindex="0"[^>]*>Finished/);
    expect(out).toMatch(/aria-selected="false" tabindex="-1"[^>]*>Active/);
  });

  it("nav item: aria-current on the active one, the count's text for screen readers", () => {
    const out = html(h(NavItem, { href: "/notifications", label: "Notifications", icon: null, active: true, count: 3, countLabel: "3 unread" }));
    expect(out).toContain('aria-current="page"');
    expect(out).toContain("bg-accent-subtle");
    expect(out).toContain('<span class="sr-only">, 3 unread</span>');
  });

  it("nav item in the rail: the label stays the link's name, visually hidden; the count is a dot", () => {
    const out = html(h(NavItem, { href: "/projects", label: "Projects", icon: null, compact: true, count: 2, countLabel: "2 unread" }));
    expect(out).toContain('<span class="sr-only">Projects</span>');
    expect(out).toContain("size-2.5 rounded-full bg-accent");
  });

  it("isActivePath matches the route and the routes under it", () => {
    expect(isActivePath("/projects", "/projects")).toBe(true);
    expect(isActivePath("/projects/12", "/projects")).toBe(true);
    expect(isActivePath("/projectsx", "/projects")).toBe(false);
    expect(isActivePath("/dashboard?x=1", "/dashboard")).toBe(true);
    expect(isActivePath(null, "/dashboard")).toBe(false);
  });

  it("switch is a role=switch with aria-checked", () => {
    expect(html(h(Switch, { checked: true, onCheckedChange: () => {}, label: "Daily summary" }))).toMatch(/role="switch" aria-checked="true" aria-label="Daily summary"/);
  });
});

describe("toast", () => {
  it("sits bottom-centre above the safe area on a phone and bottom-right from 768 px", () => {
    expect(TOAST_REGION_CLASSES).toContain("bottom-[calc(16px+env(safe-area-inset-bottom))]");
    expect(TOAST_REGION_CLASSES).toContain("justify-center");
    expect(TOAST_REGION_CLASSES).toContain("md:right-6");
    expect(TOAST_REGION_CLASSES).toContain("md:justify-end");
  });

  it("success is a status, an error an alert, the action a button", () => {
    const ok = html(h(ToastView, { toast: { title: "Theme set to Dark.", tone: "success", action: { label: "Undo", onAction: () => {} } } }));
    expect(ok).toContain('role="status"');
    expect(ok).toContain(">Undo</button>");
    expect(html(h(ToastView, { toast: { title: "Couldn't save.", tone: "error" } }))).toContain('role="alert"');
  });

  it("motion is duration-base, and reduced motion only fades", () => {
    expect(toastMotionClasses(false)).toContain("duration-base");
    expect(toastMotionClasses(false)).toContain("motion-reduce:slide-in-from-bottom-0");
    expect(toastMotionClasses(true)).toContain("fade-out-0");
  });
});

describe("R3 kit additions", () => {
  it("the text button is borderless accent-text with no padding (board 09 'Show 4 more')", () => {
    const c = buttonVariants({ variant: "text" });
    expect(c).toContain("text-accent-text");
    expect(c).toContain("!px-0");
    expect(c).toContain("bg-transparent");
  });

  it("menu items are 44 px Lato 700 16 on role tokens; the card is raised", async () => {
    const { MENU_ITEM_CLASSES, MENU_CONTENT_CLASSES } = await import("../menu");
    expect(MENU_ITEM_CLASSES).toContain("min-h-11");
    expect(MENU_ITEM_CLASSES).toContain("font-body text-base font-bold");
    expect(MENU_ITEM_CLASSES).toContain("data-[highlighted]:bg-surface-sunken");
    expect(MENU_CONTENT_CLASSES).toContain("shadow-raised");
    expect(MENU_CONTENT_CLASSES).toContain("rounded-card");
  });
});
