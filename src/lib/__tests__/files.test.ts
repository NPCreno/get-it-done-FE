import { describe, expect, it } from "vitest";
import contract from "@/app/contracts/api-contract.json";
import { FILE_LIMITS, FILE_MESSAGES, FILE_PATH_PREFIX, FILE_TYPES } from "@/app/contracts/files";
import { looksLike } from "../fileSniff";
import { shareOf, timeLeft, type Upload } from "../fileUploads";
import { badge, cleanName, fileIdsIn, fileSays, mimeOf, pastedName, readFileLine, sizeText, sortFiles, summarySays, withFileLines, writeFileLine } from "../files";
import { hasWords } from "../descriptionMark";
import { parseRich, writeRich } from "../richText";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const MB = 1024 * 1024;

describe("FEAT-31 files", () => {
  it("the limits, types and messages are the backend's", () => {
    const C = contract.files;
    expect(FILE_TYPES).toEqual(C.types);
    expect(FILE_MESSAGES).toEqual(C.messages);
    expect(FILE_PATH_PREFIX).toBe(C.pathPrefix);
    for (const [k, v] of Object.entries(FILE_LIMITS)) expect(C[k as keyof typeof FILE_LIMITS], k).toBe(v);
  });

  it("names, sizes and what is said of them", () => {
    expect([512, 1, 640 * 1024, 2.4 * MB, 25 * MB, 1.3 * 1024 * MB].map(sizeText)).toEqual(["512 bytes", "1 byte", "640 KB", "2.4 MB", "25 MB", "1.3 GB"]);
    expect([badge("a.DOCX", ""), badge("b.jpeg", ""), badge("noend", "application/pdf")]).toEqual(["DOC", "JPG", "PDF"]);
    expect(mimeOf("x.PNG")).toBe("image/png");
    expect(mimeOf("x.svg")).toBeNull();
    expect(fileSays({ name: "p.png", mime: "image/png", bytes: 2.4 * MB }, "Sam")).toBe("p.png, image, 2.4 megabytes, added by Sam");
    expect(summarySays({ count: 3, images: 2, first: A })).toBe("3 files, 2 images");
    expect(cleanName("a/b\u0000.png")).toBe("a-b.png");
    expect(cleanName(`${"x".repeat(300)}.pdf`)).toMatch(/^x+\.pdf$/);
    expect(cleanName(`${"x".repeat(300)}.pdf`)).toHaveLength(FILE_LIMITS.nameMax);
    expect(pastedName("image.png", new Date(2027, 0, 2, 9, 5, 7))).toBe("pasted-2027-01-02-090507.png");
    expect(pastedName("plan.png", new Date())).toBe("plan.png");
  });

  it("sorts out what can be added, and says why the rest can't", () => {
    const f = (name: string, size = 10) => ({ name, size });
    const { ok, no } = sortFiles([f("a.png"), f("setup.exe"), f("big.pdf", 180 * MB), f("x.xyz"), f("empty.txt", 0), f("b.csv"), f("c.pdf")], 2);
    expect(ok.map((x) => x.name)).toEqual(["a.png", "b.csv"]);
    expect(no.map((r) => r.name + r.why)).toEqual([
      "setup.exe: programs can't be added. Images, PDF, Office files, text and CSV work.",
      "big.pdf is 180 MB. Files can be up to 25 MB.",
      "x.xyz: this type can't be added. Images, PDF, Office files, text and CSV work.",
      "empty.txt is empty.",
      "c.pdf: a task can have up to 50 files.",
    ]);
  });

  it("a file's line goes through as it was, with any name", () => {
    for (const alt of ["plan.png", "a [1] (b).png", "back\\slash].png", ""]) {
      const line = writeFileLine({ id: A, alt, small: alt === "" });
      expect(readFileLine(line)).toEqual({ id: A, alt, small: alt === "" });
      expect(writeRich(parseRich(`Words\n${line}\nmore`))).toBe(`Words\n${line}\nmore`);
    }
    expect(readFileLine(`see ![a](file:${A})`)).toBeNull();
    expect(readFileLine("![a](https://x.com/a.png)")).toBeNull();
  });

  it("the files a text names, and a line for those it doesn't", () => {
    const text = withFileLines("Words", [{ id: A, name: "a.png" }, { id: B, name: "b.pdf" }]);
    expect(text).toBe(`Words\n![a.png](file:${A})\n![b.pdf](file:${B})`);
    expect(fileIdsIn(text)).toEqual([A, B]);
    expect(withFileLines("", [{ id: A, name: "a" }])).toBe(`![a](file:${A})`);
    expect(withFileLines("x", [])).toBe("x");
    expect(hasWords(withFileLines("", [{ id: A, name: "a" }]))).toBe(false);
  });

  it("the first bytes have to be what the name says", () => {
    const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
    expect(looksLike("application/pdf", bytes("%PDF-1.7"))).toBe(true);
    expect(looksLike("image/png", bytes("%PDF-1.7"))).toBe(false);
    expect(looksLike("image/png", bytes("\x89PNG\r\n\x1a\n"))).toBe(true);
    expect(looksLike(FILE_TYPES.docx, bytes("PK\x03\x04"))).toBe(true);
    expect(looksLike("text/csv", bytes("a,b\n1,2"))).toBe(true);
    expect(looksLike("text/csv", bytes("MZ\0\0"))).toBe(false);
    expect(looksLike("text/html", bytes("<html>"))).toBe(false);
  });

  it("how far the uploads are, by size, and how long they take", () => {
    const up = (bytes: number, progress: number, since = 0) => ({ bytes, progress, since, state: since ? "sending" : "waiting" }) as Upload;
    expect(shareOf([up(100, 1), up(300, 0)])).toBe(0.25);
    expect(shareOf([])).toBe(0);
    expect(timeLeft([up(100, 0.5, 1000)], 2000)).toBeNull();
    expect(timeLeft([up(100, 0.5, 1000)], 11_000)).toBe("about 10 s");
    expect(timeLeft([up(100, 0.1, 1000)], 21_000)).toBe("about 3 min");
  });
});
