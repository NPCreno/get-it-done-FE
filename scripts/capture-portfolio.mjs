#!/usr/bin/env node
/**
 * DEV-02 (plan 63): captures the portfolio screenshots in `public/developer/`. Development only; the app never
 * imports it.
 *
 * It drives the installed Chrome (or Edge) over the DevTools protocol with Node's built-in WebSocket, in a
 * throwaway headless profile that is deleted afterwards, and saves webp with sharp. Nothing is downloaded.
 *
 * DEV-03 (plan 67 §2): HD. Desktop is 1440 × 900 CSS px at 2× (2880 × 1800), the phone 390 × 844 at 3×
 * (1170 × 2532), the Stash It boards 360 × 780 at 3× (1080 × 2340). Each shot is saved twice:
 * - a lossless PNG master in `--masters` (outside the repo), named `<project>-<shot>.png`; `pnpm cms:portfolio-media`
 *   uploads these into Payload (`masterFileName` in `src/cms/seed/portfolioMedia.ts` is the same rule);
 * - webp at quality 90 in `public/developer/`, the code fallback. Budget 350 KB per desktop file, 250 KB per phone:
 *   over it, quality 86, and no lower (still over = the shot fails).
 *
 *   node scripts/capture-portfolio.mjs [--only cover,wrap-up] [--prod https://…] [--local http://localhost:3000]
 *                                      [--stash "F:/Apps/Get it done/design/stash-it"] [--blobs <dir>] [--local-token <file>]
 *                                      [--masters "F:/Apps/Get it done/design/portfolio-shots"] [--preview <dir>]
 *   node scripts/capture-portfolio.mjs --from-masters [--only …]     (re-encode the webp files from the masters only)
 *
 * Rules (plan 63 §0): only signed-out production pages (`/`, `/demo`, `/updates`), the local development preview pages
 * (`/dev/*`, sample data) and the designer's Stash It boards (made-up data). Never a real account. Look at
 * every frame before committing it.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), [])
);
const PROD = args.prod ?? "https://get-it-done-fe.vercel.app";
const LOCAL = args.local ?? "http://localhost:3000";
const STASH = args.stash ?? "F:/Apps/Get it done/design/stash-it";
/** The boards' images (`/_blob/<id>` in the artifact), saved as `<id>.png|svg`. Without them the icons are broken. */
const BLOBS = args.blobs;
/**
 * A file holding a locally signed test access token (made-up user, the local `JWT_SECRET`), for the protected
 * `/dev/*` preview pages. It is set as a cookie on the local origin only, never on production.
 */
const LOCAL_TOKEN = args["local-token"] ? readFileSync(args["local-token"], "utf8").trim() : undefined;
const ONLY = args.only ? new Set(args.only.split(",")) : null;
const PREVIEW = args.preview;
const OUT = path.resolve("public/developer");
const MASTERS = path.resolve(args.masters ?? "F:/Apps/Get it done/design/portfolio-shots");
/** webp quality, then the one fallback for a file over its budget (plan 67 §2). */
const QUALITY = 90;
const QUALITY_FLOOR = 86;
const BUDGET_KB = { desktop: 350, phone: 250 };

/** Desktop: 1440 × 900 CSS px at 2 = 2880 × 1800. Phone: 390 × 844 at 3 = 1170 × 2532. Boards: 360 × 780 at 3. */
const DESKTOP = { width: 1440, height: 900, scale: 2, mobile: false };
const PHONE = { width: 390, height: 844, scale: 3, mobile: true };
const BOARD = { width: 420, height: 900, scale: 3, mobile: false };

/**
 * A shot: `url`, `viewport`, `scheme`, optional `click` (button text, in order) and `waitFor` (a selector that
 * must exist before the capture), optional `element` (capture that element's box), and `out`. `compose` builds
 * one image from several captures (side by side halves).
 */
const SHOTS = [
  { name: "cover", out: "get-it-done/cover.webp", url: `${PROD}/demo`, viewport: DESKTOP, scheme: "light" },
  {
    name: "wrap-up",
    out: "get-it-done/wrap-up.webp",
    url: `${PROD}/demo`,
    viewport: DESKTOP,
    scheme: "light",
    click: ["Wrap up the day"],
    waitFor: '[role="dialog"]',
  },
  {
    name: "task-creator",
    out: "get-it-done/task-creator.webp",
    url: `${PROD}/demo`,
    viewport: DESKTOP,
    scheme: "light",
    click: ["New Task"],
    waitFor: '[role="dialog"]',
  },
  {
    name: "focus",
    out: "get-it-done/focus.webp",
    url: `${PROD}/demo`,
    viewport: DESKTOP,
    scheme: "light",
    click: ["Start Pomodoro"],
    waitFor: '[role="dialog"]',
  },
  { name: "home-light", out: "get-it-done/home-light.webp", url: `${PROD}/`, viewport: DESKTOP, scheme: "light" },
  { name: "home-dark", out: "get-it-done/home-dark.webp", url: `${PROD}/`, viewport: DESKTOP, scheme: "dark" },
  {
    name: "themes",
    out: "get-it-done/themes.webp",
    viewport: DESKTOP,
    // The development theme preview (`?theme=&mode=`, plan 59) on the local /demo: Calm dark on the left,
    // Field notes light on the right, each half of the same screen.
    compose: [
      { url: `${LOCAL}/demo?theme=calm&mode=dark`, scheme: "dark" },
      { url: `${LOCAL}/demo?theme=field&mode=light`, scheme: "light" },
    ],
  },
  { name: "projects", out: "get-it-done/projects.webp", url: `${LOCAL}/dev/projects`, viewport: DESKTOP, scheme: "light" },
  // DEV-05: the v1.9.x screens, all on sample data. Boards and the project page's Repeating section come from
  // the R3 preview (`/dev/projects`), the decorated Bulletin from `/dev/bulletin` (both local, `--local-token`),
  // and the release history from the signed-out production `/updates`.
  { name: "boards", out: "get-it-done/boards.webp", url: `${LOCAL}/dev/projects?page=boards&view=boards`, viewport: DESKTOP, scheme: "light" },
  { name: "repeating", out: "get-it-done/repeating.webp", url: `${LOCAL}/dev/projects?page=view`, viewport: DESKTOP, scheme: "light" },
  { name: "bulletin", out: "get-it-done/bulletin.webp", url: `${LOCAL}/dev/bulletin`, viewport: DESKTOP, scheme: "light" },
  { name: "updates", out: "get-it-done/updates.webp", url: `${PROD}/updates`, viewport: DESKTOP, scheme: "light" },
  // `month.webp` ("My month", plan 63 §2) needs a local BE and a local test account with a month of made-up
  // completions; it was skipped in DEV-02. Add it here once that exists:
  // { name: "month", out: "get-it-done/month.webp", url: `${LOCAL}/month`, viewport: DESKTOP, scheme: "light" },
  { name: "mobile-today", out: "get-it-done/mobile-today.webp", url: `${PROD}/demo`, viewport: PHONE, scheme: "light" },
  ...["budgets", "finances", "transaction", "statistics"].map((n) => ({
    name: n,
    out: `stash-it/${n}.webp`,
    board: `screen-${n}.dc.html`,
    viewport: BOARD,
    scheme: "light",
    element: `#screen-${n}`,
  })),
];

// ---------------------------------------------------------------- board server

/**
 * Serves the Stash It boards on 127.0.0.1 (random port): `/<board>.dc.html` from `--stash`, `/_blob/<id>` from
 * `--blobs`. Anything else is a 404 (the artifact runtime `support.js` isn't needed).
 */
function startBoardServer() {
  const blobs = new Map();
  if (BLOBS) for (const f of readdirSync(BLOBS)) blobs.set(path.parse(f).name, path.join(BLOBS, f));
  const types = { ".html": "text/html; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml" };
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    let file;
    const blob = url.pathname.match(/^\/_blob\/([0-9a-f]+)$/);
    if (blob) file = blobs.get(blob[1]);
    else if (/^\/screen-[a-z-]+\.dc\.html$/.test(url.pathname)) file = path.join(STASH, url.pathname.slice(1));
    if (!file || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// ---------------------------------------------------------------- browser

function findBrowser() {
  const candidates = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  ];
  const found = candidates.find((c) => existsSync(c));
  if (!found) throw new Error("No installed Chrome or Edge found.");
  return found;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  const profile = mkdtempSync(path.join(tmpdir(), "gid-capture-"));
  const proc = spawn(
    findBrowser(),
    [
      "--headless=new",
      `--user-data-dir=${profile}`,
      "--remote-debugging-port=0",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-sync",
      "--hide-scrollbars",
      "--force-color-profile=srgb",
      "about:blank",
    ],
    { stdio: "ignore" }
  );
  const portFile = path.join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  const [port] = readFileSync(portFile, "utf8").split("\n");
  const close = async () => {
    proc.kill();
    await new Promise((r) => (proc.exitCode !== null ? r() : proc.once("exit", r)));
    for (let i = 0; i < 20; i++) {
      try {
        rmSync(profile, { recursive: true, force: true });
        return;
      } catch {
        await sleep(250);
      }
    }
    console.warn(`Could not delete the temporary profile ${profile}`);
  };
  return { port, close };
}

/** One CDP page connection. */
async function openPage(port) {
  const res = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
  const target = await res.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.message}`));
      else resolve(msg.result);
    } else if (msg.method) {
      for (const l of listeners) l(msg);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      pending.set(n, { resolve, reject });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const close = async () => {
    ws.close();
    await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
  };
  return { send, on: (l) => listeners.add(l), close };
}

async function evaluate(page, expression) {
  const r = await page.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}

/** Navigates, then waits for the load event, 600 ms without network requests and the fonts. */
async function load(page, url, { viewport, scheme }) {
  await page.send("Page.enable");
  await page.send("Network.enable");
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: viewport.scale,
    mobile: viewport.mobile,
  });
  if (viewport.mobile) await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await page.send("Emulation.setEmulatedMedia", {
    features: [
      { name: "prefers-color-scheme", value: scheme },
      { name: "prefers-reduced-motion", value: "reduce" },
    ],
  });
  if (LOCAL_TOKEN && url.startsWith(LOCAL)) {
    await page.send("Network.setCookie", { name: "access_token", value: LOCAL_TOKEN, url: LOCAL, path: "/" });
  }
  const inflight = new Set();
  let lastActivity = Date.now();
  let loaded = false;
  page.on((m) => {
    if (m.method === "Network.requestWillBeSent") inflight.add(m.params.requestId);
    if (m.method === "Network.loadingFinished" || m.method === "Network.loadingFailed") inflight.delete(m.params.requestId);
    if (m.method.startsWith("Network.")) lastActivity = Date.now();
    if (m.method === "Page.loadEventFired") loaded = true;
  });
  await page.send("Page.navigate", { url });
  const deadline = Date.now() + 60_000;
  // A long-lived request (an SSE stream) never finishes: count only a quiet period, not an empty set.
  while (Date.now() < deadline && !(loaded && Date.now() - lastActivity > 600 && inflight.size <= 1)) await sleep(100);
  await evaluate(page, "document.fonts.ready.then(() => true)");
  // `next dev` chrome that isn't the app: the dev indicator and the theme preview chip.
  if (url.startsWith(LOCAL)) await evaluate(page, `(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(DEV_ONLY_CSS)}; document.head.append(s); return true; })()`);
  await sleep(400);
}

const DEV_ONLY_CSS = 'nextjs-portal{display:none!important}[role="status"]:has(> button[aria-label="End theme preview"]){display:none!important}';

async function clickText(page, label) {
  const ok = await evaluate(
    page,
    `(() => {
      const want = ${JSON.stringify(label)}.toLowerCase();
      const els = [...document.querySelectorAll('button, a, [role="button"]')].filter((el) => el.offsetParent !== null);
      const el = els.find((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().toLowerCase() === want)
        || els.find((e) => (e.textContent || '').trim().toLowerCase().startsWith(want));
      if (!el) return false;
      el.click();
      return true;
    })()`
  );
  if (!ok) throw new Error(`No visible button "${label}"`);
}

async function waitForSelector(page, selector) {
  for (let i = 0; i < 100; i++) {
    if (await evaluate(page, `Boolean(document.querySelector(${JSON.stringify(selector)}))`)) return;
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${selector}`);
}

async function capture(page, { element } = {}) {
  const params = { format: "png", captureBeyondViewport: Boolean(element) };
  if (element) {
    const box = await evaluate(
      page,
      `(() => { const r = document.querySelector(${JSON.stringify(element)}).getBoundingClientRect();
        return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }; })()`
    );
    params.clip = { ...box, scale: 1 };
  }
  const { data } = await page.send("Page.captureScreenshot", params);
  return Buffer.from(data, "base64");
}

async function shoot(port, shot, { url, scheme }) {
  const page = await openPage(port);
  try {
    await load(page, url, { viewport: shot.viewport, scheme });
    const status = await evaluate(page, "location.href");
    if (!status.startsWith(url.split("?")[0].replace(/\/$/, ""))) throw new Error(`Redirected to ${status}`);
    for (const label of shot.click ?? []) {
      await clickText(page, label);
      await sleep(300);
    }
    if (shot.waitFor) await waitForSelector(page, shot.waitFor);
    if (shot.click || shot.waitFor) await sleep(700);
    return await capture(page, shot);
  } finally {
    await page.close();
  }
}

/** Exact output size: desktop 2880 × 1800, phone 1170 × 2532, boards at 3× their CSS size. */
function targetSize(shot) {
  const v = shot.viewport;
  if (shot.element) return null;
  return { width: Math.round(v.width * v.scale), height: Math.round(v.height * v.scale) };
}

/** `get-it-done/cover.webp` → `get-it-done-cover.png` (the same rule as `masterFileName` in portfolioMedia.ts). */
const masterName = (out) => `${out.replace(/\.webp$/, "").split("/").join("-")}.png`;

/** The lossless master, at the exact output size. */
async function saveMaster(shot, png) {
  let img = sharp(png);
  const size = targetSize(shot);
  if (size) img = img.resize(size.width, size.height, { fit: "cover", position: "top" });
  const master = await img.png({ compressionLevel: 9 }).toBuffer();
  mkdirSync(MASTERS, { recursive: true });
  writeFileSync(path.join(MASTERS, masterName(shot.out)), master);
  return master;
}

/** The webp in public/developer/ from the master: quality 90, or 86 when over budget; the bytes are written as encoded. */
async function saveWebp(shot, master) {
  const file = path.join(OUT, shot.out);
  mkdirSync(path.dirname(file), { recursive: true });
  const budget = BUDGET_KB[shot.viewport === DESKTOP ? "desktop" : "phone"] * 1024;
  let quality = QUALITY;
  let webp = await sharp(master).webp({ quality, effort: 6 }).toBuffer();
  if (webp.length > budget) {
    quality = QUALITY_FLOOR;
    webp = await sharp(master).webp({ quality, effort: 6 }).toBuffer();
  }
  if (webp.length > budget) throw new Error(`${(webp.length / 1024).toFixed(1)} KB at quality ${quality} is over the ${budget / 1024} KB budget`);
  writeFileSync(file, webp);
  const { width, height } = await sharp(webp).metadata();
  if (PREVIEW) {
    mkdirSync(PREVIEW, { recursive: true });
    await sharp(webp).jpeg({ quality: 80 }).toFile(path.join(PREVIEW, `${shot.name}.jpg`));
  }
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  console.log(`${shot.out}  ${width}×${height}  q${quality}  ${kb(webp.length)}  (master ${masterName(shot.out)} ${kb(master.length)})`);
}

async function compose(port, shot) {
  const size = targetSize(shot);
  const half = Math.round(size.width / 2);
  const parts = [];
  for (const [i, part] of shot.compose.entries()) {
    const png = await shoot(port, shot, part);
    const full = await sharp(png).resize(size.width, size.height, { fit: "cover", position: "top" }).png().toBuffer();
    const left = i === 0 ? 0 : half;
    parts.push({ input: await sharp(full).extract({ left, top: 0, width: i === 0 ? half : size.width - half, height: size.height }).png().toBuffer(), left, top: 0 });
  }
  // A 4 px divider so the split reads as two themes, not a rendering fault.
  const divider = await sharp({ create: { width: 4, height: size.height, channels: 3, background: "#9A9A9A" } }).png().toBuffer();
  parts.push({ input: divider, left: half - 2, top: 0 });
  return sharp({ create: { width: size.width, height: size.height, channels: 3, background: "#000" } }).composite(parts).png().toBuffer();
}

/** `--from-masters`: no browser; re-encode every webp from the masters already in `--masters`. */
async function fromMasters() {
  const failures = [];
  for (const shot of SHOTS) {
    if (ONLY && !ONLY.has(shot.name)) continue;
    try {
      await saveWebp(shot, readFileSync(path.join(MASTERS, masterName(shot.out))));
    } catch (err) {
      failures.push(shot.name);
      console.error(`${shot.name}: ${err.message}`);
    }
  }
  if (failures.length) process.exitCode = 1;
}

async function main() {
  if ("from-masters" in args) return fromMasters();
  const { port, close } = await launch();
  const boards = await startBoardServer();
  const failures = [];
  try {
    for (const shot of SHOTS) {
      if (ONLY && !ONLY.has(shot.name)) continue;
      if (shot.board) shot.url = `http://127.0.0.1:${boards.address().port}/${shot.board}`;
      try {
        const png = shot.compose ? await compose(port, shot) : await shoot(port, shot, shot);
        await saveWebp(shot, await saveMaster(shot, png));
      } catch (err) {
        failures.push(shot.name);
        console.error(`${shot.name}: ${err.message}${shot.optional ? " (optional, skipped)" : ""}`);
      }
    }
  } finally {
    boards.close();
    await close();
  }
  if (failures.length) process.exitCode = 1;
}

main();
