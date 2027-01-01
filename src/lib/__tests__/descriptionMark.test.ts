import { describe, expect, it } from "vitest";
import { checklistCount, descriptionSays, descriptionStart } from "../descriptionMark";
import { parseRich, richPreview, type ListBlock } from "../richText";

const TEXT = "## Before launch\n- [x] Pricing page\n  - [ ] New **screenshots**\n- [ ] Link in the [newsletter](https://x.com)\n```\n- [ ] not a tick\n```";

describe("FEAT-30 what lists say about a description", () => {
  it("counts the checklist as the reader does, and not inside a code block", () => {
    const checks = parseRich(TEXT).filter((b): b is ListBlock => b.type === "li" && b.kind === "check");
    expect(checklistCount(TEXT)).toEqual({ done: checks.filter((c) => c.checked).length, total: checks.length });
    expect(descriptionSays(TEXT)).toBe("Has description, checklist 1 of 3");
    expect(checklistCount("just words [x] here")).toBeNull();
    expect(descriptionSays("just words")).toBe("Has description");
  });

  it("starts with the words, without the marks", () => {
    expect(descriptionStart(TEXT)).toBe(richPreview(TEXT));
    expect(descriptionStart("2 \\* 3 = ~~5~~ `6`")).toBe("2 * 3 = 5 6");
    expect(descriptionStart("a".repeat(150))).toBe(`${"a".repeat(100)}…`);
  });
});
