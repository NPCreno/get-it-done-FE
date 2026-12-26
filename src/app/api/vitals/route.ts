import { NextRequest } from "next/server";
import { parseVital, vitalLine, VITALS_MAX_BYTES } from "@/lib/vitals";

/**
 * PERF-03: one Core Web Vital from a real visit (`components/WebVitals`), written as a single `[vitals]` line to the
 * server log (Vercel runtime logs; filter on `[vitals]`). Signed in or out. Always 204, so a bad body tells the
 * sender nothing; a body over 2 KB is ignored. `console.warn` because the lint allows only warn and error.
 */
export async function POST(req: NextRequest) {
  const length = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > 0 && length <= VITALS_MAX_BYTES) {
    const report = parseVital((await req.text()).slice(0, VITALS_MAX_BYTES));
    if (report) console.warn(vitalLine(report));
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
