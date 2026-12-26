import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createPresence, PAGE_IN_MAX_MS } from "@/hooks/presence";

/**
 * UX-05 (2026-11-25): page entrances, modal pops, the loader hand-off and navigation chrome were
 * halved at the user's request. These tests stop a later edit from silently bringing back the
 * slow staggers (the old `fade-in-delay-4` settled 1.3 s after navigation).
 */
const read = (rel: string) => readFileSync(path.resolve(__dirname, "../../../..", rel), "utf8");
const css = read("src/app/(frontend)/globals.css");

/** The declarations of one top-level rule, whitespace-collapsed. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  if (!m) throw new Error(`no rule ${selector} in globals.css`);
  return m[1].replace(/\s+/g, " ").trim();
}

describe("UX-05: globals.css page entrance timings (§1a)", () => {
  it.each([
    [".fade-in", "animation: fadeIn 0.2s ease-out;"],
    [".fade-in-delay-0", "animation: fadeIn 0.2s ease-out 0s both;"],
    [".fade-in-delay-1", "animation: fadeIn 0.2s ease-out 0.1s both;"],
    [".fade-in-delay-2", "animation: fadeIn 0.25s ease-out 0.2s both;"],
    [".fade-in-delay-3", "animation: fadeIn 0.3s ease-out 0.25s both;"],
    [".fade-in-delay-4", "animation: fadeIn 0.35s ease-out 0.3s both;"],
    [".fade-in-left", "animation: fadeInLeft 0.25s ease-out both;"],
    [".fade-in-left-delay-1", "animation-delay: 0.05s;"],
    [".fade-in-left-delay-2", "animation-delay: 0.15s;"],
    [".fade-in-left-delay-3", "animation-delay: 0.2s;"],
    [".fade-in-left-delay-4", "animation-delay: 0.25s;"],
  ])("%s", (selector, declaration) => {
    expect(rule(selector)).toBe(declaration);
  });

  it("the modal pop is 0.075 s (§1d)", () => {
    expect(rule(".modal-popup")).toBe("animation: fadePop 0.075s ease-out;");
  });

  it("no page entrance or pop runs past the UX-05 ceilings (0.35 s, 0.3 s delay, 0.1 s pop)", () => {
    const seconds = (s: string) => [...s.matchAll(/(\d*\.?\d+)s\b/g)].map((m) => Number(m[1]));
    for (const sel of [".fade-in", ".fade-in-delay-0", ".fade-in-delay-1", ".fade-in-delay-2", ".fade-in-delay-3", ".fade-in-delay-4", ".fade-in-left"]) {
      const [duration, delay = 0] = seconds(rule(sel));
      expect(duration, sel).toBeLessThanOrEqual(0.35);
      expect(delay, sel).toBeLessThanOrEqual(0.3);
    }
    expect(seconds(rule(".modal-popup"))[0]).toBeLessThanOrEqual(0.1);
  });
});

// §1b (the dashboard stat cards' framer timings) went with the stat card itself: R6 draws board 18's stats, which
// have no entrance of their own (the page-in covers them).

describe("UX-05: loader hand-off hooks (§1c)", () => {
  it("the presence exit defaults to 100 ms", () => {
    const delays: number[] = [];
    const p = createPresence({
      show: true,
      setTimeout: (_cb, ms) => {
        delays.push(ms);
        return 1;
      },
      clearTimeout: () => {},
    });
    p.set(false);
    expect(delays).toEqual([100]);
  });

  it("usePresence defaults to 100 ms too", () => {
    expect(read("src/hooks/usePresence.ts")).toContain("exitMs = 100)");
  });

  it("the page-in fallback is 200 ms", () => {
    expect(PAGE_IN_MAX_MS).toBe(200);
  });
});

describe("UX-05: modal and navigation chrome (§1d)", () => {
  // R1: the old sidebar, drawer and hamburger are gone. The board 07 shell's sheet and the kit dialog use board
  // 01's own motion (duration-slow, 320 ms): plan 54 §0.6, "except where a board gives its own".
  it("the kit sheet and dialog use board 01's duration-slow", () => {
    expect(read("src/app/components/ui/overlay.tsx").match(/duration-slow/g)?.length).toBeGreaterThanOrEqual(3);
  });

  // ARCH-03: the old 100 ms confirmation modal is gone; Pomodoro's switch confirm is the kit ConfirmDialog
  // (duration-slow above), so no one-off modal motion is left to pin.
  it("the legacy confirmation modal is gone", () => {
    expect(existsSync(path.resolve(__dirname, "../../../..", "src/app/components/modals/confirmation.tsx"))).toBe(false);
    expect(read("src/app/components/modals/pomodoro.tsx")).toContain("<ConfirmDialog");
  });
});
