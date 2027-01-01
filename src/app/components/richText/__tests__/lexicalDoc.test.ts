import { $getSelection, $isRangeSelection, createEditor } from "lexical";
import { describe, expect, it } from "vitest";
import { $load, $placeCaret, $readBlocks, $readText, RICH_NODES } from "../lexicalDoc";

const editorWith = (text: string, at?: { line: number; offset: number } | null) => {
  const editor = createEditor({
    nodes: RICH_NODES,
    onError: (e) => {
      throw e;
    },
  });
  editor.update(
    () => {
      const placed = $load(text);
      if (at !== undefined) $placeCaret(placed, at);
    },
    { discrete: true }
  );
  return editor;
};
const through = (text: string) => editorWith(text).getEditorState().read($readText);
const caret = (text: string, at: { line: number; offset: number } | null) =>
  editorWith(text, at)
    .getEditorState()
    .read(() => {
      const s = $getSelection();
      if (!$isRangeSelection(s)) return null;
      const t = s.anchor.getNode().getTextContent();
      return `${t.slice(0, s.anchor.offset)}|${t.slice(s.anchor.offset)}`;
    });

describe("FEAT-30 the editor's document", () => {
  it("gives every format back as it was", () => {
    for (const text of [
      "",
      "plain\n\ntwo lines down",
      "# Goal\n## Small\nShip **yearly** *now* ~~old~~ `npm i` ***both***",
      "- a\n  - b\n    - c\n  - d\n- e",
      "3. a\n4. b\n  1. c\n5. d",
      "- [x] done\n- [ ] open\n  - [ ] under",
      "- a\n1. b\n- [ ] c\n- d",
      "- a\n  1. b\n  - c",
      "> one\n> two\nafter",
      "> one\n\n> two",
      "```\nx = 1\n\n  y\n```",
      "a\n---\nb",
      "---",
      "see https://x.com/a, or [the **doc**](https://x.com/b?c=d)",
      "1\\. not a list\n\\# nor a heading\n\\*stars\\*",
      "- \n- [ ] ",
    ])
      expect(through(text), text).toBe(text);
  });

  it("knows which node each line is", () => {
    const text = "# a\n- [ ] b\n- [x] c\n> d\n> e";
    const { blocks, keys } = editorWith(text).getEditorState().read($readBlocks);
    expect(blocks).toHaveLength(5);
    expect(new Set(keys).size).toBe(4);
    expect(keys[3]).toBe(keys[4]);
  });

  it("puts the caret where the reader was clicked", () => {
    expect(caret("one\ntwo words", { line: 1, offset: 3 })).toBe("two| words");
    expect(caret("a **bold** c", { line: 0, offset: 4 })).toBe("bo|ld");
    expect(caret("see [the doc](https://x.com) now", { line: 0, offset: 7 })).toBe("the| doc");
    expect(caret("> one\n> two", { line: 1, offset: 1 })).toBe("t|wo");
    expect(caret("x\n```\nab\ncd\n```", { line: 1, offset: 4 })).toBe("c|d");
    expect(caret("one\ntwo", { line: 0, offset: 99 })).toBe("one|");
    expect(caret("one\ntwo", null)).toBe("two|");
    expect(caret("- a\n  - bcd", { line: 1, offset: 1 })).toBe("b|cd");
  });
});
