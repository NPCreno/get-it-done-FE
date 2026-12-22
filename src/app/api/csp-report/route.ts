import { NextRequest } from "next/server";
import { parseCspReport } from "@/lib/csp";

/** A report is a few hundred bytes; anything far bigger is not one. */
const MAX_BYTES = 16 * 1024;

/**
 * SEC-10: browsers post Content Security Policy violations here (`report-uri` and `report-to`). Each one becomes a
 * single `[csp]` warning line in the server log: the directive, the blocked origin and path, the page path. Query
 * strings and fragments are dropped. Always 204, so a bad body tells the sender nothing.
 */
export async function POST(req: NextRequest) {
  const length = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > 0 && length <= MAX_BYTES) {
    const text = (await req.text()).slice(0, MAX_BYTES);
    for (const v of parseCspReport(text)) {
      console.warn(`[csp] ${v.disposition || "enforce"} ${v.directive} blocked=${v.blocked || "-"} page=${v.page || "-"}`);
    }
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
