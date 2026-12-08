import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { OG_ALT } from "./(frontend)/(marketing)/seo";

/**
 * RD-6 (plan 58 §6): board 03's Open Graph image, redrawn in Field notes (light). `next/og` renders without CSS
 * variables, so the §6 palette is written out here (exempt in rd2Tokens.test.ts). The fonts are files in the repo
 * (`(marketing)/og-fonts/`, SIL Open Font License): nothing is fetched from Google at build or request time.
 * It lives at the app root, not in `(marketing)`: Next suffixes a metadata route inside a route group with a hash
 * (`/opengraph-image-xxxxxx`), and `/opengraph-image` is the URL the pages, `openRoutes` and the docs name.
 */
export const alt = OG_ALT;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const C = {
  page: "#F3F6F1",
  ink: "#14201A",
  tile: "#1F5C46",
  onTile: "#FFFFFF",
  card: "#FFFFFF",
  line: "#D5DED3",
  done: "#1F5C46",
  struck: "#4F5E55",
} as const;

/** Board 03's card rows, word for word: three done (struck through), two open. */
export const OG_ROWS = [
  { title: "Reply to Marta about the lease", done: true },
  { title: "Draft Q4 budget notes", done: true },
  { title: "Review pull request #212", done: true },
  { title: "Book the dentist for Thursday", done: false },
  { title: "30-minute run", done: false },
] as const;

const FONT_DIR = join(process.cwd(), "src/app/(frontend)/(marketing)/og-fonts");
const font = (file: string) => readFile(join(FONT_DIR, file));

function Check({ px, stroke }: { px: number; stroke: number }) {
  return (
    <svg width={px} height={px} viewBox="0 0 24 24" fill="none" stroke={C.onTile} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export default async function OpenGraphImage() {
  const [serif, body, bold, extra] = await Promise.all([
    font("InstrumentSerif-Regular.ttf"),
    font("Manrope-Medium.ttf"),
    font("Manrope-Bold.ttf"),
    font("Manrope-ExtraBold.ttf"),
  ]);
  const doneCount = OG_ROWS.filter((r) => r.done).length;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 56,
          padding: "72px 72px 72px 80px",
          background: C.page,
          color: C.ink,
          fontFamily: "Manrope",
          fontWeight: 500,
        }}
      >
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: C.tile, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Check px={24} stroke={2.5} />
            </div>
            <span style={{ fontWeight: 800, fontSize: 26, letterSpacing: "-0.03em" }}>get it done</span>
          </div>
          <div style={{ fontFamily: "Instrument Serif", fontWeight: 400, fontSize: 64, lineHeight: "66px", letterSpacing: "-0.01em" }}>
            Finish today&apos;s list without the stress.
          </div>
          <div style={{ fontSize: 24, lineHeight: "32px", maxWidth: 420 }}>A short list, a 25-minute timer, and a clear count of what you got done.</div>
        </div>

        <div style={{ width: 470, display: "flex", flexDirection: "column", background: C.card, borderRadius: 24, border: `1px solid ${C.line}`, overflow: "hidden" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "20px 20px 16px" }}>
            <span style={{ fontFamily: "Instrument Serif", fontSize: 28, lineHeight: 1 }}>Today</span>
            <span style={{ fontWeight: 700, fontSize: 17, lineHeight: 1, color: C.struck }}>
              {`${doneCount} of ${OG_ROWS.length} done`}
            </span>
          </div>
          <div style={{ display: "flex", gap: 4, padding: "0 20px 16px" }}>
            {OG_ROWS.map((r, i) => (
              <div key={i} style={{ flex: 1, height: 8, borderRadius: 99, background: r.done ? C.done : C.line }} />
            ))}
          </div>
          {OG_ROWS.map((r, i) => (
            <div
              key={r.title}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "14px 20px",
                ...(i === 0 ? { borderTop: `1px solid ${C.line}` } : {}),
                ...(i === OG_ROWS.length - 1 ? {} : { borderBottom: `1px solid ${C.line}` }),
                fontSize: 19,
                lineHeight: "26px",
              }}
            >
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 999,
                  border: `2px solid ${r.done ? C.done : C.struck}`,
                  background: r.done ? C.done : "transparent",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {r.done ? <Check px={16} stroke={3} /> : null}
              </div>
              <span style={r.done ? { color: C.struck, textDecoration: "line-through" } : { color: C.ink }}>{r.title}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Instrument Serif", data: serif, weight: 400, style: "normal" },
        { name: "Manrope", data: body, weight: 500, style: "normal" },
        { name: "Manrope", data: bold, weight: 700, style: "normal" },
        { name: "Manrope", data: extra, weight: 800, style: "normal" },
      ],
    }
  );
}
