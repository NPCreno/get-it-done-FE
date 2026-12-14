import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DEFAULT_BOARD_FILTERS } from "@/lib/boards";
import { BoardFiltersPanel } from "../BoardFiltersPanel";

const render = (props: Partial<Parameters<typeof BoardFiltersPanel>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(BoardFiltersPanel, {
      boardTitle: "Home",
      value: { ...DEFAULT_BOARD_FILTERS, sort: "due" },
      shared: true,
      onChange: () => {},
      ...props,
    })
  );

describe("FEAT-15b board filters panel", () => {
  it("assignee and sort are real radio groups: one name each, the saved choice checked", () => {
    const html = render();
    const radios = [...html.matchAll(/<input type="radio"[^>]*>/g)].map((m) => m[0]);
    expect(radios).toHaveLength(5); // Me, Anyone; Manual, Due date, Priority
    const names = new Set(radios.map((r) => /name="([^"]+)"/.exec(r)?.[1]));
    expect(names.size).toBe(2);
    expect(radios.filter((r) => r.includes("checked")).map((r) => /value="([^"]+)"/.exec(r)?.[1])).toEqual(["anyone", "due"]);
  });

  it("every control is off until the saved filters load", () => {
    const html = render({ disabled: true });
    expect(html).toMatch(/<input[^>]*id="board-q-Home"[^>]*disabled/);
    expect([...html.matchAll(/<input type="radio"[^>]*>/g)].every((m) => m[0].includes("disabled"))).toBe(true);
    expect([...html.matchAll(/<button[^>]*aria-pressed[^>]*>/g)].every((m) => m[0].includes("disabled"))).toBe(true);
  });
});
