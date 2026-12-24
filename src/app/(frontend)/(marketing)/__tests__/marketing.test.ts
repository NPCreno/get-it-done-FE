import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import { BLOCK_COMPONENTS, RenderBlocks } from "../blocks/RenderBlocks";
import { CtaBand } from "../blocks/CtaBand";
import { FeatureIndex } from "../blocks/FeatureIndex";
import { FeatureSplit } from "../blocks/FeatureSplit";
import { HabitShowcase } from "../blocks/HabitShowcase";
import { Hero } from "../blocks/Hero";
import { Steps } from "../blocks/Steps";
import { calendarLevel, MONTH_COUNTS } from "../blocks/visuals/MonthCalendarCard";
import { MarketingFooter } from "../globals/MarketingFooter";
import { MarketingHeader } from "../globals/MarketingHeader";
import { hasStickyBar, stickyVisible } from "../globals/stickyVisible";
import { footer, header, homeBlocks, type HomeBlock } from "../home.content";
import { MarketingShell } from "../MarketingShell";
import { applyDeviceMode, MK_MODE_SCRIPT } from "../modeScript";
import { HomeView } from "../HomeView";
import { PricingView } from "../pricing/PricingView";
import { CODE_HOME } from "@/cms/codeContent";
import { pricing } from "../pricing/pricing.content";

const html = (el: ReactElement) => renderToStaticMarkup(el);
/** `/` as served with the code content (CMS-01: the CMS-off fallback): the marketing shell around the home page. */
const shell = (child: ReactElement) => html(createElement(MarketingShell, { header, footer }, child));
const homeMarkup = () => shell(createElement(HomeView, { content: CODE_HOME }));
const count = (s: string, needle: string | RegExp) => (typeof needle === "string" ? s.split(needle).length - 1 : (s.match(needle) ?? []).length);

describe("RD-6 §8.1: home.content.ts is board 21's blocks, Payload-shaped", () => {
  it("every block has a known blockType, in board 21's order", () => {
    expect(homeBlocks.map((b) => b.blockType)).toEqual(["hero", "featureSplit", "habitShowcase", "featureIndex", "steps", "ctaBand"]);
    for (const b of homeBlocks) expect(Object.keys(BLOCK_COMPONENTS)).toContain(b.blockType);
  });

  it("featureIndex has 5 items and steps has 3", () => {
    const by = <T extends HomeBlock["blockType"]>(t: T) => homeBlocks.find((b) => b.blockType === t) as Extract<HomeBlock, { blockType: T }>;
    expect(by("featureIndex").items).toHaveLength(5);
    expect(by("steps").items).toHaveLength(3);
  });

  it("every CTA URL is /signup or /demo", () => {
    const urls = homeBlocks.flatMap((b) => ("primaryCta" in b ? [b.primaryCta.url, b.secondaryCta.url] : []));
    expect(urls.length).toBe(4);
    for (const u of urls) expect(["/signup", "/demo"]).toContain(u);
  });

  it("every accent word occurs in its heading, and no string carries HTML", () => {
    for (const b of homeBlocks) expect(b.heading, b.blockType).toContain(b.headingEm);
    expect(JSON.stringify({ homeBlocks, header, footer })).not.toMatch(/<[a-z/]/i);
  });

  it("no placeholder text anywhere in the content", () => {
    const strings: string[] = [];
    const walk = (v: unknown): void => {
      if (typeof v === "string") strings.push(v);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk({ homeBlocks, header, footer, pricing });
    expect(strings.length).toBeGreaterThan(80);
    for (const s of strings) {
      expect(s).not.toContain("[");
      expect(s).not.toMatch(/TODO|lorem/i);
    }
  });

  it("the hero heading and the CTA labels are board 21's, word for word", () => {
    const hero = homeBlocks[0];
    expect(hero.heading).toBe("Finish the day feeling good about it.");
    expect(header.primaryCta.label).toBe("Get Started Free");
    expect(header.secondaryCta.label).toBe("Try the Demo");
  });

  it("the calendar levels are board 21's (0, ≤2, ≤4, ≤6, more)", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 9].map(calendarLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
    expect(MONTH_COUNTS).toHaveLength(30);
  });
});

describe("RD-6 §8.2: RenderBlocks", () => {
  it("maps each known type to its component", () => {
    expect(BLOCK_COMPONENTS).toEqual({ hero: Hero, featureSplit: FeatureSplit, habitShowcase: HabitShowcase, featureIndex: FeatureIndex, steps: Steps, ctaBand: CtaBand });
  });

  it("renders each block on its own", () => {
    for (const b of homeBlocks) expect(html(createElement(RenderBlocks, { blocks: [b] })).length, b.blockType).toBeGreaterThan(100);
  });

  it("an unknown type renders nothing, and the known blocks around it still render", () => {
    const unknown = { blockType: "pricingTable" } as unknown as HomeBlock;
    expect(html(createElement(RenderBlocks, { blocks: [unknown] }))).toBe("");
    expect(html(createElement(RenderBlocks, { blocks: [unknown, homeBlocks[5]] }))).toContain("Give yourself some");
    expect(html(createElement(RenderBlocks, { blocks: [{ blockType: "constructor" } as unknown as HomeBlock] }))).toBe("");
  });
});

describe("RD-6 §8.3: the static markup of /", () => {
  const s = homeMarkup();

  it("has exactly one h1, the hero's", () => {
    expect(count(s, "<h1")).toBe(1);
    expect(s).toMatch(/<h1[^>]*>Finish the day feeling <em[^>]*>good<\/em> about it\.<\/h1>/);
  });

  it("has the #f and #h anchors", () => {
    expect(s).toContain('id="f"');
    expect(s).toContain('id="h"');
  });

  it("the hero CTAs go to /signup and /demo", () => {
    const hero = s.slice(s.indexOf("data-mk-hero-ctas"), s.indexOf("The demo opens the real dashboard"));
    expect(hero).toMatch(/href="\/signup"[^>]*>Get Started Free</);
    expect(hero).toMatch(/href="\/demo"[^>]*>Try the Demo<svg/);
  });

  it("has no placeholder link and no board tag", () => {
    expect(s).not.toContain('href="#"');
    expect(s).not.toMatch(/block: |global: /);
  });

  it("is Field notes in the device mode: the wrapper, then the mode script at once", () => {
    expect(s).toMatch(/^<div data-theme="field" data-mode="light" class="mk-root[^"]*"><script>\(function applyDeviceMode/);
  });

  it("the hero preview is one image to assistive tech, with board 21's label; the calendar is hidden", () => {
    expect(s).toContain(`role="img" aria-label="The dashboard&#x27;s Today&#x27;s wins card, with sample data"`);
    expect(s).toMatch(/<div class="grid grid-cols-7 gap-1\.5" aria-hidden="true">/);
  });

  it("the Move to tomorrow pill is not interactive", () => {
    expect(s).toMatch(/<span class="[^"]*">Move to tomorrow<\/span>/);
    expect(s).not.toMatch(/<(button|a)[^>]*>Move to tomorrow/);
  });

  it("landmarks: header, nav Site, main, footer", () => {
    for (const tag of ["<header", '<nav aria-label="Site"', "<main", "<footer"]) expect(s).toContain(tag);
  });
});

describe("RD-6 §8.4: header and footer", () => {
  it("the Pricing link goes to /pricing and is current on /pricing only", () => {
    const onPricing = html(createElement(MarketingHeader, { current: "/pricing" }));
    expect(onPricing).toMatch(/<a aria-current="page"[^>]*href="\/pricing">Pricing</);
    expect(count(onPricing, 'aria-current="page"')).toBe(1);
    const onHome = html(createElement(MarketingHeader, { current: "/" }));
    expect(onHome).toMatch(/href="\/pricing"[^>]*>Pricing</);
    expect(onHome).not.toContain("aria-current");
  });

  it("Features and How it works work from /pricing too", () => {
    const s = html(createElement(MarketingHeader, { current: "/pricing" }));
    expect(s).toContain('href="/#f"');
    expect(s).toContain('href="/#h"');
  });

  it("the footer is minimal: the tagline, Product and Legal (LEGAL-01), no Company", () => {
    const s = html(createElement(MarketingFooter));
    expect(s).toContain("A task tracker that keeps score kindly.");
    expect(s).toContain(">Product<");
    expect(s).toContain(">Legal<");
    expect(s).not.toMatch(/Company</);
    for (const href of ["/privacy", "/terms"]) expect(s).toContain(`href="${href}"`);
    for (const href of ["/demo", "/pricing", "/login", "/signup"]) expect(s).toContain(`href="${href}"`);
    expect(s).not.toContain('href="#"');
  });

  it("the base line is © <this year> Get It Done", () => {
    expect(html(createElement(MarketingFooter))).toContain(`© ${new Date().getFullYear()} Get It Done`);
    expect(html(createElement(MarketingFooter, { year: 2031 }))).toContain("© 2031 Get It Done");
  });
});

describe("RD-6 §8.5: the sticky bar", () => {
  it("shows only when the hero CTAs and the ctaBand are both off screen", () => {
    expect(stickyVisible({ heroCtasVisible: false, ctaBandVisible: false })).toBe(true);
    expect(stickyVisible({ heroCtasVisible: true, ctaBandVisible: false })).toBe(false);
    expect(stickyVisible({ heroCtasVisible: false, ctaBandVisible: true })).toBe(false);
    expect(stickyVisible({ heroCtasVisible: true, ctaBandVisible: true })).toBe(false);
  });

  it("exists on the homepage only (no hero on /pricing)", () => {
    expect(hasStickyBar("/")).toBe(true);
    expect(hasStickyBar("/pricing")).toBe(false);
    expect(hasStickyBar(null)).toBe(false);
  });

  it("starts hidden and out of the tab order", () => {
    const s = homeMarkup();
    expect(s).toMatch(/inert="" aria-hidden="true" data-visible="false"/);
  });
});

describe("RD-6 §8.6: the mode script", () => {
  const el = () => {
    const attrs: Record<string, string> = { "data-mode": "light" };
    return { attrs, setAttribute: (n: string, v: string) => void (attrs[n] = v) };
  };

  it("sets data-mode from prefers-color-scheme", () => {
    const dark = el();
    applyDeviceMode(dark, (q) => ({ matches: q === "(prefers-color-scheme: dark)" }));
    expect(dark.attrs["data-mode"]).toBe("dark");
    const light = el();
    applyDeviceMode(light, () => ({ matches: false }));
    expect(light.attrs["data-mode"]).toBe("light");
  });

  it("never throws (no element, or matchMedia failing)", () => {
    expect(() => applyDeviceMode(null, () => ({ matches: true }))).not.toThrow();
    expect(() =>
      applyDeviceMode(el(), () => {
        throw new Error("no matchMedia");
      })
    ).not.toThrow();
  });

  it("the inline script itself runs on the script's parent", () => {
    for (const matches of [true, false]) {
      const wrapper = el();
      const document = { currentScript: { parentElement: wrapper } };
      const window = { matchMedia: () => ({ matches }) };
      new Function("document", "window", MK_MODE_SCRIPT)(document, window);
      expect(wrapper.attrs["data-mode"]).toBe(matches ? "dark" : "light");
    }
  });
});

describe("RD-6 §8.9: /pricing", () => {
  const s = shell(createElement(PricingView, {}));

  it("one plan card: Free, $0, board 05's five rows, Get Started Free", () => {
    expect(count(s, "<article")).toBe(1);
    expect(s).toMatch(/<h2[^>]*>Free<\/h2>/);
    expect(s).toContain(">$0<");
    expect(s).toContain("Free for now. No card needed.");
    for (const f of pricing.plan.features) expect(s).toContain(f);
    expect(s).toMatch(/href="\/signup"[^>]*>Get Started Free</);
  });

  it("the three questions, one h1, and no Reserved slot or sticky bar", () => {
    expect(count(s, "<dt")).toBe(3);
    expect(s).toContain("Is it really free?");
    expect(s).toContain("Do I need an account to try it?");
    expect(s).toContain("Can I delete my account?");
    expect(count(s, "<h1")).toBe(1);
    expect(s).not.toMatch(/Reserved/i);
  });
});
