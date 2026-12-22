import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { apiSources, cspFor, newNonce, parseCspReport, sitePolicy, stripUrl } from "../lib/csp";

/**
 * SEC-10: the Content Security Policy (`src/lib/csp.ts`) and how the proxy sends it.
 */
const SECRET = "test-secret-for-sec10-csp";
const API = "https://get-it-done-be.onrender.com/api";
let proxy: (req: NextRequest) => Promise<Response>;

beforeAll(async () => {
  vi.stubEnv("JWT_SECRET", SECRET);
  ({ proxy } = await import("../proxy"));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("JWT_SECRET", SECRET);
});

const directive = (policy: string, name: string) =>
  policy
    .split("; ")
    .find((d) => d === name || d.startsWith(`${name} `))
    ?.split(" ")
    .slice(1);

const prod = { NEXT_PUBLIC_API_URL: API, NODE_ENV: "production", VERCEL_ENV: "production" };

describe("site policy", () => {
  const { value, name, nonced } = cspFor("/dashboard", "abc123", prod);

  it("is enforced and carries the nonce", () => {
    expect(name).toBe("Content-Security-Policy");
    expect(nonced).toBe(true);
    expect(directive(value, "script-src")).toEqual(["'self'", "'nonce-abc123'", "'wasm-unsafe-eval'"]);
  });

  it("never allows inline or eval scripts in production", () => {
    expect(directive(value, "script-src")).not.toContain("'unsafe-inline'");
    expect(directive(value, "script-src")).not.toContain("'unsafe-eval'");
  });

  it("lets the browser reach the API, its chat socket, Blob uploads and the Lottie fire", () => {
    const connect = directive(value, "connect-src")!;
    expect(connect).toEqual(expect.arrayContaining(["'self'", "https://get-it-done-be.onrender.com", "wss://get-it-done-be.onrender.com"]));
    expect(connect).toEqual(expect.arrayContaining(["https://vercel.com/api/blob/", "https://lottie.host"]));
  });

  it("locks plugins, base, forms and framing", () => {
    expect(directive(value, "object-src")).toEqual(["'none'"]);
    expect(directive(value, "base-uri")).toEqual(["'self'"]);
    expect(directive(value, "form-action")).toEqual(["'self'"]);
    expect(directive(value, "frame-ancestors")).toEqual(["'self'"]);
    expect(directive(value, "frame-src")).toEqual(["'none'"]);
    expect(directive(value, "upgrade-insecure-requests")).toEqual([]);
    expect(directive(value, "report-uri")).toEqual(["/api/csp-report"]);
  });

  it("forbids framing the OAuth consent page", () => {
    expect(directive(cspFor("/oauth/authorize", "n", prod).value, "frame-ancestors")).toEqual(["'none'"]);
  });

  it("adds eval and the dev websocket only in development", () => {
    const dev = cspFor("/", "n", { NEXT_PUBLIC_API_URL: API, NODE_ENV: "development" }).value;
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(directive(dev, "connect-src")).toContain("ws:");
    expect(directive(dev, "upgrade-insecure-requests")).toBeUndefined();
  });

  it("allows Vercel's toolbar on previews only", () => {
    const preview = cspFor("/", "n", { ...prod, VERCEL_ENV: "preview" }).value;
    expect(directive(preview, "script-src")).toContain("https://vercel.live");
    expect(directive(preview, "frame-src")).toEqual(["https://vercel.live"]);
    expect(value).not.toContain("vercel.live");
  });

  it("can be switched to Report-Only", () => {
    expect(cspFor("/", "n", { ...prod, CSP_REPORT_ONLY: "true" }).name).toBe("Content-Security-Policy-Report-Only");
  });
});

describe("CMS policies", () => {
  it("reports the admin policy without a nonce", () => {
    const admin = cspFor("/admin/collections/releases", "n", prod);
    expect(admin.name).toBe("Content-Security-Policy-Report-Only");
    expect(admin.nonced).toBe(false);
    expect(admin.value).not.toContain("nonce-");
    expect(directive(admin.value, "frame-ancestors")).toEqual(["'self'"]);
  });

  it("locks CMS data and files", () => {
    for (const path of ["/cms-api/releases", "/cms-media/a.png"]) {
      const c = cspFor(path, "n", prod);
      expect(c.name).toBe("Content-Security-Policy");
      expect(directive(c.value, "default-src")).toEqual(["'none'"]);
    }
  });
});

describe("helpers", () => {
  it("derives the API's http and socket origins", () => {
    expect(apiSources(API)).toEqual(["https://get-it-done-be.onrender.com", "wss://get-it-done-be.onrender.com"]);
    expect(apiSources("http://localhost:3001/api")).toEqual(["http://localhost:3001", "ws://localhost:3001"]);
    expect(apiSources(undefined)).toEqual([]);
    expect(apiSources("javascript:alert(1)")).toEqual([]);
    expect(sitePolicy({ nonce: "n", apiUrl: "nope", dev: false, preview: false })).not.toContain("nope");
  });

  it("makes a fresh 128-bit nonce each time", () => {
    const a = newNonce();
    expect(atob(a)).toHaveLength(16);
    expect(newNonce()).not.toBe(a);
  });

  it("drops query strings and fragments from reported URLs", () => {
    expect(stripUrl("https://a.test/reset-password?token=x#y")).toBe("https://a.test/reset-password");
    expect(stripUrl("inline")).toBe("inline");
    expect(stripUrl("data:image/png;base64,AAA")).toBe("data:");
    expect(stripUrl(5)).toBe("");
  });

  it("reads both report formats and ignores anything else", () => {
    const legacy = JSON.stringify({ "csp-report": { "effective-directive": "script-src-elem", "blocked-uri": "https://evil.test/x.js?q=1", "document-uri": "https://site.test/dashboard?a=b", disposition: "enforce" } });
    expect(parseCspReport(legacy)).toEqual([{ directive: "script-src-elem", blocked: "https://evil.test/x.js", page: "https://site.test/dashboard", disposition: "enforce" }]);
    const api = JSON.stringify([{ type: "csp-violation", body: { effectiveDirective: "connect-src", blockedURL: "wss://x.test/ws", documentURL: "https://site.test/", disposition: "report" } }, { type: "deprecation", body: {} }]);
    expect(parseCspReport(api)).toEqual([{ directive: "connect-src", blocked: "wss://x.test/ws", page: "https://site.test/", disposition: "report" }]);
    expect(parseCspReport("not json")).toEqual([]);
    expect(parseCspReport('{"a":1}')).toEqual([]);
  });
});

describe("proxy", () => {
  const request = (path: string, cookie?: string) => {
    const headers = new Headers();
    if (cookie) headers.set("cookie", cookie);
    return new NextRequest(new URL(path, "https://example.test"), { headers });
  };

  it("sends the policy on a page it lets through, and hands Next the same nonce", async () => {
    const res = await proxy(request("/pricing"));
    const policy = res.headers.get("content-security-policy")!;
    const nonce = /'nonce-([^']+)'/.exec(policy)![1];
    expect(res.headers.get("x-middleware-request-x-nonce")).toBe(nonce);
    expect(res.headers.get("x-middleware-request-content-security-policy")).toBe(policy);
    expect(res.headers.get("reporting-endpoints")).toBe('csp="/api/csp-report"');
  });

  it("sends a new nonce on every request", async () => {
    const a = (await proxy(request("/pricing"))).headers.get("content-security-policy");
    const b = (await proxy(request("/pricing"))).headers.get("content-security-policy");
    expect(a).not.toBe(b);
  });

  it("sends it on redirects too", async () => {
    const res = await proxy(request("/dashboard"));
    expect(res.status).toBe(307);
    expect(res.headers.get("content-security-policy")).toContain("object-src 'none'");
  });

  it("sends it to a signed-in user on a protected page", async () => {
    const token = await new SignJWT({ sub: "1" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("15m").sign(new TextEncoder().encode(SECRET));
    const res = await proxy(request("/dashboard", `access_token=${token}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toContain("'nonce-");
  });

  it("lets violation reports in signed out", async () => {
    const res = await proxy(request("/api/csp-report"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });
});
