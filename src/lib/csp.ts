/**
 * SEC-10: the Content Security Policy. Pure, so it can be tested without Next; `src/proxy.ts` sends it.
 *
 * - The site (every page except the CMS) gets a per-request nonce: Next puts it on its own scripts when it reads the
 *   policy from the request, and the two inline theme scripts (`NO_FLASH_SCRIPT`, `MK_MODE_SCRIPT`) read it from the
 *   `x-nonce` request header. Every page is already rendered per request (the root layout reads the appearance
 *   cookie), so the nonce costs no static rendering.
 * - No 'strict-dynamic': every script comes from this origin ('self'), and Vercel's preview toolbar needs a host.
 * - Styles keep 'unsafe-inline': React `style` props, Recharts, Sonner and Next fonts write inline styles.
 * - The Payload admin (`/admin`) has its own policy, sent as Report-Only until it has been checked with the CMS on
 *   (the CMS is off on previews). `/cms-api` and `/cms-media` answer data and files, so they get a locked policy.
 * - Violations are reported to `/api/csp-report`, which writes one line to the server log.
 * - `CSP_REPORT_ONLY=true` turns the site policy into Report-Only too (a switch for an emergency, set in Vercel).
 */

export const CSP_REPORT_PATH = "/api/csp-report";
export const NONCE_HEADER = "x-nonce";

type Env = Record<string, string | undefined>;

export interface CspContext {
  nonce: string;
  /** `NEXT_PUBLIC_API_URL`, the backend base (REST, SSE and the chat socket). */
  apiUrl: string | undefined;
  /** `next dev`: React needs eval, and the dev server's websocket. */
  dev: boolean;
  /** A Vercel preview deployment: Vercel's comments toolbar. */
  preview: boolean;
}

export interface CspHeader {
  name: "Content-Security-Policy" | "Content-Security-Policy-Report-Only";
  value: string;
  /** True when Next must read the nonce from the request (the site policy). */
  nonced: boolean;
}

/** 16 random bytes, base64. Web Crypto, so it runs in the proxy and in tests alike. */
export function newNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

/** `https://x.onrender.com/api` → `["https://x.onrender.com", "wss://x.onrender.com"]`. Empty when it isn't http(s). */
export function apiSources(apiUrl: string | undefined): string[] {
  if (!apiUrl) return [];
  try {
    const url = new URL(apiUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") return [];
    const socket = url.protocol === "https:" ? "wss:" : "ws:";
    return [url.origin, `${socket}//${url.host}`];
  } catch {
    return [];
  }
}

/** Public Vercel Blob stores: bulletin stickers and backgrounds, CMS media. */
const BLOB_STORES = "https://*.public.blob.vercel-storage.com";
/** `@vercel/blob/client` `upload()` sends the bulletin images here. */
const BLOB_UPLOAD_API = "https://vercel.com/api/blob/";
/** The legacy streak flame: the .lottie file, and the player's WASM, which it fetches from jsdelivr or unpkg. */
const LOTTIE = ["https://lottie.host", "https://cdn.jsdelivr.net/npm/@lottiefiles/", "https://unpkg.com/@lottiefiles/"];
/** Payload's code fields load Monaco from jsdelivr. */
const MONACO = "https://cdn.jsdelivr.net/npm/monaco-editor@";

/** Vercel's preview toolbar (vercel.com/docs/vercel-toolbar), previews only. */
const VERCEL_LIVE = {
  script: ["https://vercel.live"],
  connect: ["https://vercel.live", "wss://ws-us3.pusher.com"],
  img: ["https://vercel.live", "https://vercel.com"],
  style: ["https://vercel.live"],
  font: ["https://vercel.live", "https://assets.vercel.com"],
  frame: ["https://vercel.live"],
};

function serialize(directives: Record<string, string[]>): string {
  return Object.entries(directives)
    .map(([name, values]) => (values.length ? `${name} ${values.join(" ")}` : name))
    .join("; ");
}

const reporting = { "report-uri": [CSP_REPORT_PATH], "report-to": ["csp"] };

/** The site's policy: every page, the app, the marketing pages and the BFF routes. */
export function sitePolicy(ctx: CspContext, frameAncestors: "'self'" | "'none'" = "'self'"): string {
  const pv = ctx.preview;
  return serialize({
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${ctx.nonce}'`, "'wasm-unsafe-eval'", ...(ctx.dev ? ["'unsafe-eval'"] : []), ...(pv ? VERCEL_LIVE.script : [])],
    "style-src": ["'self'", "'unsafe-inline'", ...(pv ? VERCEL_LIVE.style : [])],
    "img-src": ["'self'", "data:", "blob:", BLOB_STORES, ...(pv ? VERCEL_LIVE.img : [])],
    "font-src": ["'self'", "data:", ...(pv ? VERCEL_LIVE.font : [])],
    "connect-src": [
      "'self'",
      ...apiSources(ctx.apiUrl),
      BLOB_STORES,
      BLOB_UPLOAD_API,
      ...LOTTIE,
      ...(ctx.dev ? ["ws:"] : []),
      ...(pv ? VERCEL_LIVE.connect : []),
    ],
    "media-src": ["'self'", "data:", "blob:"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "frame-src": pv ? VERCEL_LIVE.frame : ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    // The admin's live preview frames the site's pages; nobody else may.
    "frame-ancestors": [frameAncestors],
    ...(ctx.dev ? {} : { "upgrade-insecure-requests": [] }),
    ...reporting,
  });
}

/** The Payload admin. No nonce (Payload's own scripts are not checked with one yet). */
export function adminPolicy(ctx: Pick<CspContext, "dev">): string {
  return serialize({
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(ctx.dev ? ["'unsafe-eval'"] : []), MONACO],
    "style-src": ["'self'", "'unsafe-inline'", MONACO],
    "img-src": ["'self'", "data:", "blob:", BLOB_STORES],
    "font-src": ["'self'", "data:", MONACO],
    "connect-src": ["'self'", BLOB_STORES, MONACO, ...(ctx.dev ? ["ws:"] : [])],
    "worker-src": ["'self'", "blob:"],
    "frame-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'self'"],
    ...reporting,
  });
}

/** CMS data and files (`/cms-api`, `/cms-media`): nothing in them may run or load anything. */
export const LOCKED_POLICY = serialize({ "default-src": ["'none'"], "frame-ancestors": ["'self'"], sandbox: [] });

/**
 * FEAT-31 a task's file opened on its own: nothing in it may load or run anything here. Not sandboxed: the browser's PDF
 * viewer doesn't start in a sandbox (it has its own).
 */
export const FILE_POLICY = serialize({
  "default-src": ["'none'"],
  "img-src": ["'self'"],
  "media-src": ["'self'"],
  "style-src": ["'unsafe-inline'"],
  "object-src": ["'self'"],
  "frame-ancestors": ["'none'"],
});

function flag(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === "true";
}

/** The header for one request path. */
export function cspFor(pathname: string, nonce: string, env: Env = process.env): CspHeader {
  const ctx: CspContext = {
    nonce,
    apiUrl: env.NEXT_PUBLIC_API_URL,
    dev: env.NODE_ENV === "development",
    preview: env.VERCEL_ENV === "preview",
  };
  const under = (route: string) => pathname === route || pathname.startsWith(`${route}/`);
  if (under("/cms-api") || under("/cms-media")) {
    return { name: "Content-Security-Policy", value: LOCKED_POLICY, nonced: false };
  }
  if (/^\/api\/files\/[0-9a-f-]{36}$/i.test(pathname)) {
    return { name: "Content-Security-Policy", value: FILE_POLICY, nonced: false };
  }
  if (under("/admin")) {
    return { name: "Content-Security-Policy-Report-Only", value: adminPolicy(ctx), nonced: false };
  }
  // FEAT-07d: the OAuth consent page is never framed.
  const value = sitePolicy(ctx, under("/oauth") ? "'none'" : "'self'");
  return { name: flag(env.CSP_REPORT_ONLY) ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy", value, nonced: true };
}

// ---------------------------------------------------------------- reports

/** One violation, reduced to what the log line needs. No query strings or fragments (they can hold tokens). */
export interface CspViolation {
  directive: string;
  blocked: string;
  page: string;
  disposition: string;
}

const MAX_FIELD = 200;

/** `https://a.b/c?d#e` → `https://a.b/c`; keywords (`inline`, `eval`, `data`) stay as they are. */
export function stripUrl(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  let out = value;
  try {
    const url = new URL(value);
    out = url.protocol === "http:" || url.protocol === "https:" || url.protocol === "wss:" || url.protocol === "ws:" ? `${url.origin}${url.pathname}` : url.protocol;
  } catch {
    // Not a URL: a keyword such as "inline" or "eval".
  }
  return out.replace(/[\r\n\t]/g, " ").slice(0, MAX_FIELD);
}

function str(value: unknown): string {
  return typeof value === "string" ? value.replace(/[\r\n\t]/g, " ").slice(0, MAX_FIELD) : "";
}

function fromLegacy(r: Record<string, unknown>): CspViolation {
  return {
    directive: str(r["effective-directive"] ?? r["violated-directive"]),
    blocked: stripUrl(r["blocked-uri"]),
    page: stripUrl(r["document-uri"]),
    disposition: str(r.disposition),
  };
}

function fromReportingApi(r: Record<string, unknown>): CspViolation {
  return {
    directive: str(r.effectiveDirective),
    blocked: stripUrl(r.blockedURL),
    page: stripUrl(r.documentURL),
    disposition: str(r.disposition),
  };
}

/**
 * Pure. The violations in a report body: `report-uri` sends `{"csp-report": {...}}`, the Reporting API
 * (`report-to`) sends `[{type: "csp-violation", body: {...}}]`. Anything else is none. At most 10.
 */
export function parseCspReport(text: string): CspViolation[] {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return [];
  }
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
  if (isObj(json) && isObj(json["csp-report"])) return [fromLegacy(json["csp-report"])];
  if (Array.isArray(json)) {
    return json
      .filter((e): e is Record<string, unknown> => isObj(e) && e.type === "csp-violation" && isObj(e.body))
      .slice(0, 10)
      .map((e) => fromReportingApi(e.body as Record<string, unknown>));
  }
  return [];
}
