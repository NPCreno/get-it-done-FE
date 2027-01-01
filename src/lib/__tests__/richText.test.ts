import { describe, expect, it } from "vitest";
import {
  BOLD,
  CODE,
  ITALIC,
  STRIKE,
  checklistAt,
  findCheck,
  isUrl,
  parseInline,
  parseRich,
  richPreview,
  richSummary,
  safeHref,
  setCheck,
  withoutLines,
  writeInline,
  writeRich,
  type Block,
  type Run,
} from "../richText";

const strip = (blocks: Block[]) =>
  blocks.map((b) => {
    const { line, ...rest } = b;
    void line;
    return rest;
  });
const back = (text: string) => writeRich(parseRich(text));

describe("FEAT-30 rich text: reading", () => {
  it("reads the thirteen formats", () => {
    const text = [
      "# Goal",
      "## Before launch",
      "Ship **yearly** *now* ~~later~~ `npm i` [doc](https://x.com/a)",
      "- one",
      "  - two",
      "1. first",
      "2. second",
      "- [x] done",
      "- [ ] open",
      "> said",
      "```",
      "a * b",
      "```",
      "---",
      "end",
    ].join("\n");
    expect(strip(parseRich(text))).toEqual([
      { type: "h", level: 1, runs: [{ text: "Goal", marks: 0 }] },
      { type: "h", level: 2, runs: [{ text: "Before launch", marks: 0 }] },
      {
        type: "p",
        runs: [
          { text: "Ship ", marks: 0 },
          { text: "yearly", marks: BOLD },
          { text: " ", marks: 0 },
          { text: "now", marks: ITALIC },
          { text: " ", marks: 0 },
          { text: "later", marks: STRIKE },
          { text: " ", marks: 0 },
          { text: "npm i", marks: CODE },
          { text: " ", marks: 0 },
          { text: "doc", marks: 0, href: "https://x.com/a" },
        ],
      },
      { type: "li", kind: "ul", depth: 0, checked: false, start: 1, runs: [{ text: "one", marks: 0 }] },
      { type: "li", kind: "ul", depth: 1, checked: false, start: 1, runs: [{ text: "two", marks: 0 }] },
      { type: "li", kind: "ol", depth: 0, checked: false, start: 1, runs: [{ text: "first", marks: 0 }] },
      { type: "li", kind: "ol", depth: 0, checked: false, start: 2, runs: [{ text: "second", marks: 0 }] },
      { type: "li", kind: "check", depth: 0, checked: true, start: 1, runs: [{ text: "done", marks: 0 }] },
      { type: "li", kind: "check", depth: 0, checked: false, start: 1, runs: [{ text: "open", marks: 0 }] },
      { type: "quote", runs: [{ text: "said", marks: 0 }] },
      { type: "code", text: "a * b" },
      { type: "hr" },
      { type: "p", runs: [{ text: "end", marks: 0 }] },
    ]);
    expect(back(text)).toBe(text);
  });

  it("leaves old plain text exactly as it was", () => {
    for (const text of [
      "Ask Sam for the new logo files.",
      "a\n\nb\n  c",
      "5 * 3 * 2 = 30",
      "snake_case_name and C:\\Users\\me",
      "** not bold",
      "a ~ b ~~ c",
      "see [1] and (2)",
      "#hashtag and -5",
      "2 > 1",
      "`unclosed",
      "https://x.com/a_b*c, then more",
      "\\\\server\\share",
    ]) {
      expect(back(text)).toBe(text);
      expect(parseRich(text).every((b) => b.type === "p" && b.runs.every((r) => r.marks === 0))).toBe(true);
    }
    expect(parseRich("")).toEqual([]);
    expect(parseRich("  \n")).toEqual([]);
  });

  it("takes levels from any indent, and [] as a checkbox", () => {
    const depths = (t: string) => parseRich(t).map((b) => (b.type === "li" ? b.depth : -1));
    expect(depths("1. a\n   - b\n     - c\n   - d\n2. e")).toEqual([0, 1, 2, 1, 0]);
    expect(depths("\t- a\n- b\n\n  - c")).toEqual([0, 0, -1, 0]);
    expect(back("[] milk\n* eggs")).toBe("- [ ] milk\n- eggs");
  });

  it("keeps an unclosed code block as text", () => {
    expect(parseRich("```\nabc").map((b) => b.type)).toEqual(["p", "p"]);
    expect(back("```\nabc")).toBe("\\```\nabc");
    expect(back(back("```\nabc"))).toBe(back("```\nabc"));
  });
});

describe("FEAT-30 rich text: links", () => {
  it("opens web and mail addresses only", () => {
    expect(safeHref("https://x.com")).toBe("https://x.com");
    expect(safeHref("www.x.com/a")).toBe("https://www.x.com/a");
    expect(safeHref("a@b.co")).toBe("mailto:a@b.co");
    for (const bad of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,x", "//x.com", "/trash", "https://", "x", "https://a b", "java\nscript:x"])
      expect(safeHref(bad)).toBeNull();
    expect(parseInline("[x](javascript:alert)").some((r) => r.href)).toBe(false);
    expect(isUrl("https://x.com/a?b=c")).toBe(true);
    expect(isUrl("see https://x.com")).toBe(false);
  });

  it("links a bare address without the sentence around it", () => {
    expect(parseInline("(see https://x.com/a_(b)). Ok")).toEqual([
      { text: "(see ", marks: 0 },
      { text: "https://x.com/a_(b)", marks: 0, href: "https://x.com/a_(b)" },
      { text: "). Ok", marks: 0 },
    ]);
  });
});

describe("FEAT-30 rich text: writing", () => {
  it("escapes what would read as formatting", () => {
    const p = (text: string): Block[] => [{ type: "p", runs: [{ text, marks: 0 }] }];
    for (const text of ["**a**", "# x", "- x", "1. x", "12) x", "> x", "---", "[ ] x", "[] x", "```", "`a`", "[a](b)", "\\*a*", "~~a~~", "  - x", "a\\", "*a*\\"]) {
      const md = writeRich(p(text));
      expect(strip(parseRich(md)), md).toEqual(strip(p(text)));
    }
    // An address in plain text still opens; the brackets around it stay text.
    expect(parseInline(writeInline([{ text: "[a](https://x.com)", marks: 0 }])).map((r) => r.text)).toEqual(["[a](", "https://x.com", ")"]);
    const li: Block[] = [{ type: "li", kind: "ul", depth: 0, checked: false, start: 1, runs: [{ text: "[ ] x", marks: 0 }] }];
    expect(strip(parseRich(writeRich(li)))).toEqual(li);
  });

  it("moves spaces out of the marks and joins marks side by side", () => {
    expect(writeInline([{ text: "bold ", marks: BOLD }, { text: "x", marks: 0 }])).toBe("**bold** x");
    const mixed: Run[] = [
      { text: "a", marks: BOLD },
      { text: "b", marks: ITALIC },
      { text: "c", marks: BOLD | ITALIC | STRIKE },
      { text: "d`e", marks: CODE },
    ];
    expect(parseInline(writeInline(mixed))).toEqual(mixed);
    expect(writeInline([{ text: "  ", marks: BOLD }])).toBe("  ");
  });

  it("numbers lists on from where they start", () => {
    expect(back("3. a\n3. b\n   1. x\n   1. y\n9. c")).toBe("3. a\n4. b\n  1. x\n  2. y\n5. c");
  });

  it("fences code that holds a fence", () => {
    const code: Block[] = [{ type: "code", text: "```\nx\n```" }];
    expect(strip(parseRich(writeRich(code)))).toEqual(code);
  });

  it("gives back any runs it is given (random text and marks)", () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
    const bits = ["a", "b c", " ", "*", "**", "`", "~~", "[", "](", ")", "\\", "https://x.com/q", ".", "é", "_", "- ", "1. ", "#"];
    for (let i = 0; i < 4000; i++) {
      const runs: Run[] = Array.from({ length: 1 + rnd(5) }, () => ({
        text: Array.from({ length: 1 + rnd(4) }, () => bits[rnd(bits.length)]).join(""),
        marks: rnd(3) ? 0 : rnd(16),
        ...(rnd(6) ? {} : { href: "https://y.com/z" }),
      }));
      const md = writeRich([{ type: "p", runs }]);
      const words = (b: Block[]) => b.map((x) => ("runs" in x ? x.runs.map((r) => r.text).join("") : `<${x.type}>`)).join("\n");
      const plain = runs.map((r) => r.text).join("");
      expect(words(parseRich(md)), JSON.stringify([runs, md])).toBe(md === "" ? "" : plain);
      if (md === "") expect(plain.trim()).toBe("");
      // Written once more, it is the same text: saving without a change never changes it.
      expect(back(md)).toBe(md);
    }
  });

  it("stays fast on hostile text", () => {
    const t = Date.now();
    for (const s of ["*a ", "**a*", "[", "`", "\\", "~~a", "[a](", "***a ", "`` "]) parseRich(s.repeat(Math.floor(10_000 / s.length)));
    expect(Date.now() - t).toBeLessThan(3000);
  });
});

describe("FEAT-30 rich text: checklists and previews", () => {
  const text = "# Goal\n- [x] Price\n- [ ] Screens\n  - [ ] Dark\ntext\n- [ ] Screens";
  it("ticks one line and finds it again after an edit", () => {
    expect(setCheck(text, 2, true)).toBe(text.replace("- [ ] Screens\n  ", "- [x] Screens\n  "));
    expect(setCheck(text, 1, false)?.split("\n")[1]).toBe("- [ ] Price");
    expect(setCheck(text, 0, true)).toBeNull();
    expect(setCheck(text, 99, true)).toBeNull();
    expect(findCheck(`new\n${text}`, text, 2)).toBe(3);
    expect(findCheck("gone", text, 2)).toBeNull();
  });
  it("takes a whole checklist out", () => {
    const lines = checklistAt(parseRich(text), 2).map((b) => b.line!);
    expect(lines).toEqual([1, 2, 3]);
    expect(withoutLines(text, lines)).toBe("# Goal\ntext\n- [ ] Screens");
    expect(checklistAt(parseRich(text), 4)).toEqual([]);
  });
  it("says what is inside", () => {
    expect(richSummary(parseRich(text))).toBe("1 heading, checklist 1 of 4 done");
    expect(richSummary(parseRich("plain"))).toBe("");
    expect(richPreview("# Goal\n\nShip the **new** page")).toBe("Goal · Ship the new page");
    expect(richPreview("x".repeat(300))).toBe(`${"x".repeat(100)}…`);
  });
});
