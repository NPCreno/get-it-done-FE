import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CHECK_GEOMETRY, DONE_TIMING, NOT_DUE_CHECK, doneCheckLabel, doneTitleClasses, doneToastCopy, phaseMs } from "../doneMoment";
import { DoneCheck } from "../DoneCheck";

const css = readFileSync(join(process.cwd(), "src/app/(frontend)/globals.css"), "utf8");
const tokens = readFileSync(join(process.cwd(), "src/styles/theme-tokens.css"), "utf8");

describe("the done check, UX-09 direction C Ripple", () => {
  it("timeline: sweep 0–150, fill 150–220, tick 200–340, ripple 210–360; uncheck 150 with a 100 ms fade", () => {
    const t = DONE_TIMING;
    expect(t.sweepMs).toBe(150);
    expect([t.fillDelayMs, t.fillDelayMs + t.fillMs]).toEqual([150, 220]);
    expect([t.tickDelayMs, t.tickDelayMs + t.tickMs]).toEqual([200, 340]);
    expect([t.rippleDelayMs, t.rippleDelayMs + t.rippleMs]).toEqual([210, 360]);
    expect(t.checkMs).toBe(360);
    expect([t.uncheckMs, t.uncheckFadeMs, t.reducedFadeMs]).toEqual([150, 100, 100]);
  });

  it("taps are ignored for the phase's length (360 check, 150 uncheck, 100 reduced)", () => {
    expect(phaseMs("checking", false)).toBe(360);
    expect(phaseMs("unchecking", false)).toBe(150);
    expect(phaseMs("checking", true)).toBe(100);
    expect(phaseMs("idle", false)).toBe(0);
  });

  it("the CSS plays the spec's keyframes at the spec's times", () => {
    expect(css).toContain("animation: gc-sweep 150ms ease-in-out both");
    expect(css).toContain("animation: gc-fill 70ms 150ms cubic-bezier(.2, .8, .2, 1) both");
    expect(css).toContain("animation: gc-tick 140ms 200ms ease-out both");
    expect(css).toContain("animation: gc-ripple 150ms 210ms ease-out both");
    expect(css).toContain("animation: gc-unsweep 150ms ease-in both");
    expect(css).toMatch(/@keyframes gc-ripple \{ from \{ opacity: \.7; transform: scale\(1\); \} to \{ opacity: 0; transform: scale\(1\.9\); \} \}/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.gid-check/);
    // the sweep's dash is the ring's circumference
    expect(css).toContain(`--gc-c: ${CHECK_GEOMETRY.circumference.toFixed(4)}px`);
  });

  it("colours: Classic fills with the amber accent, Calm and Field with their completed green", () => {
    const block = (t: string) => tokens.split(`[data-theme="${t}"] {`)[1].split("}")[0];
    expect(block("classic")).toMatch(/--done-fill: var\(--accent-fill\);\s*--on-done-fill: var\(--on-accent\);/);
    for (const t of ["calm", "field"]) expect(block(t)).toMatch(/--done-fill: var\(--completed\);\s*--on-done-fill: var\(--on-completed\);/);
  });

  it("copy and labels", () => {
    expect(doneToastCopy(4)).toBe("Done. That's 4 today.");
    expect(doneCheckLabel("Sweep floor")).toBe("Mark Sweep floor done");
  });

  it("the done title is secondary with a border-strong strike", () => {
    expect(doneTitleClasses(true)).toContain("text-secondary line-through decoration-border-strong");
    expect(doneTitleClasses(false)).not.toContain("line-through");
  });

  it("a 44 px checkbox; idle on first render, so a task that was already done never plays", () => {
    const open = renderToStaticMarkup(h(DoneCheck, { done: false, title: "T", onToggle: () => {} }));
    expect(open).toContain("size-11");
    expect(open).toContain('role="checkbox"');
    expect(open).toContain('aria-checked="false"');
    expect(open).toContain('data-state="off"');
    expect(open).toContain('data-phase="idle"');
    expect(open).toContain('aria-label="Mark T done"');
    const done = renderToStaticMarkup(h(DoneCheck, { done: true, title: "T", onToggle: () => {} }));
    expect(done).toContain('aria-checked="true"');
    expect(done).toContain('data-state="on"');
    expect(done).toContain('data-phase="idle"');
  });

  it("not due: a dashed 2.5 px ring at .6", () => {
    expect(NOT_DUE_CHECK).toContain("border-dashed");
    expect(NOT_DUE_CHECK).toContain("border-[2.5px]");
    expect(NOT_DUE_CHECK).toContain("opacity-60");
  });
});
