import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BURST_DOTS, DONE_TIMING, burstDirection, doneCheckLabel, doneTitleClasses, doneToastCopy } from "../doneMoment";
import { DoneCheck } from "../DoneCheck";

describe("the done moment (board 02)", () => {
  it("timings: fill 0–120 ms, tick 200 ms, burst 120–440 ms, 8 px out", () => {
    expect(DONE_TIMING.fillMs).toBe(120);
    expect(DONE_TIMING.tickMs).toBe(200);
    expect(DONE_TIMING.burstDelayMs).toBe(120);
    expect(DONE_TIMING.burstDelayMs + DONE_TIMING.burstMs).toBe(440);
    expect(DONE_TIMING.burstDistancePx).toBe(8);
  });

  it("six dots, each moving away from the centre", () => {
    expect(BURST_DOTS).toHaveLength(6);
    const top = burstDirection(BURST_DOTS[0]);
    expect(top.y).toBeLessThan(-0.9); // straight up
    const bottom = burstDirection(BURST_DOTS[3]);
    expect(bottom.y).toBeGreaterThan(0.9);
    for (const d of BURST_DOTS) expect(Math.hypot(burstDirection(d).x, burstDirection(d).y)).toBeCloseTo(1, 5);
  });

  it("copy and labels as drawn", () => {
    expect(doneToastCopy(4)).toBe("Done. That's 4 today.");
    expect(doneCheckLabel(false, "Reply to Marta about the lease")).toBe("Mark done: Reply to Marta about the lease");
    expect(doneCheckLabel(true, "Reply to Marta about the lease")).toBe("Mark not done: Reply to Marta about the lease");
  });

  it("the done title is secondary with a border-strong strike", () => {
    expect(doneTitleClasses(true)).toContain("text-secondary line-through decoration-border-strong");
    expect(doneTitleClasses(false)).not.toContain("line-through");
  });

  it("the check is a 44 px button; open is an outline, done is filled with a tick; no burst on first render", () => {
    const open = renderToStaticMarkup(h(DoneCheck, { done: false, title: "T", onToggle: () => {} }));
    expect(open).toContain("size-11");
    expect(open).toContain("border-border-strong");
    expect(open).toContain('aria-pressed="false"');
    expect(open).not.toContain("<svg");
    const done = renderToStaticMarkup(h(DoneCheck, { done: true, title: "T", onToggle: () => {} }));
    expect(done).toContain("bg-completed");
    expect(done).toContain("<svg");
    expect(done).not.toContain("data-burst"); // a task that was already done never celebrates
  });
});
