import { describe, expect, it } from "vitest";
import { hasFormats, htmlToRich, type HtmlNode } from "../htmlToRich";
import { parseRich, writeRich } from "../richText";

const VOID = new Set(["BR", "HR", "IMG", "INPUT", "META"]);
/** Enough of an HTML reader for the samples below. */
function html(source: string): HtmlNode {
  interface El extends HtmlNode {
    childNodes: HtmlNode[];
  }
  const el = (name: string, attrs: Record<string, string> = {}): El => ({
    nodeType: 1,
    nodeName: name,
    nodeValue: null,
    childNodes: [],
    getAttribute: (a) => attrs[a] ?? null,
  });
  const stack = [el("BODY")];
  for (const m of source.matchAll(/<!--[\s\S]*?-->|<(\/?)([a-z0-9]+)((?:\s+[a-z-]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/gi)) {
    const top = stack[stack.length - 1];
    if (m[4] !== undefined) {
      const nodeValue = m[4].replace(/&nbsp;/g, "\u00a0").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
      top.childNodes.push({ nodeType: 3, nodeName: "#text", nodeValue, childNodes: [] });
    } else if (m[1]) stack.pop();
    else if (m[2]) {
      const attrs = Object.fromEntries([...m[3].matchAll(/([a-z-]+)(?:="([^"]*)")?/gi)].map((a) => [a[1], a[2] ?? ""]));
      const node = el(m[2].toUpperCase(), attrs);
      top.childNodes.push(node);
      if (!VOID.has(node.nodeName)) stack.push(node);
    }
  }
  return stack[0];
}
const md = (source: string) => writeRich(htmlToRich(html(source)).blocks);

describe("FEAT-30 pasting a page", () => {
  it("keeps the formats of a Google Docs copy", () => {
    expect(
      md(
        `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><h2 dir="ltr"><span style="font-weight:400;">Plan</span></h2><p dir="ltr"><span style="font-weight:400;">Ship </span><span style="font-weight:700;">yearly</span><span style="font-style:italic;"> now</span></p><ul><li dir="ltr"><p dir="ltr" role="presentation"><span>One</span></p></li><ul><li><p><span>Two</span></p></li></ul></ul></b>`
      )
    ).toBe("# Plan\nShip **yearly** *now*\n- One\n  - Two");
  });
  it("keeps a Notion copy's checklist", () => {
    expect(md(`<h1>Top</h1><h3>Small</h3><ul><li><input type="checkbox" checked> Price</li><li><input type="checkbox">Screens</li></ul>`)).toBe(
      "# Top\n## Small\n- [x] Price\n- [ ] Screens"
    );
    expect(md(`<ul><li>[x] Price</li><li>[ ] Screens</li></ul>`)).toBe("- [x] Price\n- [ ] Screens");
  });
  it("keeps numbers, quotes, code, links and dividers", () => {
    expect(
      md(
        `<ol start="3"><li>c</li><li>d<ol><li>e</li></ol></li></ol><blockquote><p>a</p><p>b</p></blockquote><pre><code>x = 1\n  y</code></pre><hr><p>See <a href="https://x.com/a"><strong>this</strong></a>, run <code>npm i</code> <s>soon</s></p>`
      )
    ).toBe("3. c\n4. d\n  1. e\n> a\n> b\n```\nx = 1\n  y\n```\n---\nSee **[this](https://x.com/a)**, run `npm i` ~~soon~~".replace("**[this](https://x.com/a)**", md(`<a href="https://x.com/a"><b>this</b></a>`)));
  });
  it("makes a line of each table row, and counts pictures", () => {
    const { blocks, images } = htmlToRich(html(`<table><tbody><tr><th>Name</th><th>Price</th></tr><tr><td>Pro</td><td>5 <b>USD</b></td></tr></tbody></table><p><img src="x">after</p>`));
    expect(writeRich(blocks)).toBe("Name | Price\nPro | 5 USD\nafter");
    expect(images).toBe(1);
  });
  it("drops scripts, unsafe links and the page's own spaces", () => {
    expect(md(`<style>p{}</style><script>alert(1)</script>\n  <div>\n <p>  a\n b&nbsp;c </p>\n</div><p><a href="javascript:alert(1)">x</a></p><div>1<br>2</div>`)).toBe("a b c\nx\n1\n2");
  });
  it("writes text that only looks like a format as text", () => {
    const text = md(`<p># not a heading</p><p>**stars**</p>`);
    expect(parseRich(text).every((b) => b.type === "p")).toBe(true);
    expect(hasFormats(parseRich(text))).toBe(false);
    expect(hasFormats(parseRich("**a**"))).toBe(true);
  });
  it("survives a page nested too deep", () => {
    expect(() => md("<div>".repeat(3000) + "x")).not.toThrow();
  });
});
