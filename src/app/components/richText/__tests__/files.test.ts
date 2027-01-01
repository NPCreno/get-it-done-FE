import { $getNodeByKey, $getRoot, createEditor } from "lexical";
import { describe, expect, it } from "vitest";
import { $isFileNode, $load, $readText, RICH_NODES } from "../lexicalDoc";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("FEAT-31 files in the editor's document", () => {
  it("a file is a block of its own, and the text comes back as it was", () => {
    const text = `Intro\n![a \\[1\\].png](file:${A} "small")\n- item\n![b.pdf](file:${B})`;
    const editor = createEditor({
      nodes: RICH_NODES,
      onError: (e) => {
        throw e;
      },
    });
    editor.update(() => void $load(text), { discrete: true });
    const state = editor.getEditorState();
    const files = state.read(() => $getRoot().getChildren().filter($isFileNode).map((n) => ({ key: n.getKey(), ...n.getFile() })));
    expect(files.map(({ id, small }) => ({ id, small }))).toEqual([{ id: A, small: true }, { id: B, small: false }]);
    expect(state.read($readText).trimEnd()).toBe(text);
    editor.update(
      () => {
        const n = $getNodeByKey(files[0].key);
        if ($isFileNode(n)) n.setFile({ small: false });
      },
      { discrete: true }
    );
    expect(editor.getEditorState().read($readText)).not.toContain("small");
  });
});
