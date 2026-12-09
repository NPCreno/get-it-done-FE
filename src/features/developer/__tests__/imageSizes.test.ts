import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../../next.config.mjs";
import { PHONE_CSS_WIDTH, SHOT_QUALITY, SHOT_SIZES } from "../imageSizes";

/** DEV-03 (plan 67 §3, §5): the portfolio shots are served at quality 90 from HD files. */

const root = path.resolve(__dirname, "../../../..");
const css = readFileSync(path.join(root, "src/features/developer/bento.css"), "utf8");
const component = readFileSync(path.join(root, "src/features/developer/components/bento/PhoneShot.tsx"), "utf8");

describe("DEV-03: HD serving", () => {
  const images = (nextConfig as (phase: string) => { images?: { qualities?: number[]; formats?: string[] } })("phase-production-server").images;

  it("SHOT_QUALITY is listed in images.qualities (Next 16 refuses an unlisted quality), 75 stays the default", () => {
    expect(images?.qualities).toContain(SHOT_QUALITY);
    expect(images?.qualities).toContain(75);
    expect(SHOT_QUALITY).toBe(90);
  });

  it("AVIF first, then WebP", () => expect(images?.formats).toEqual(["image/avif", "image/webp"]));

  it("every portfolio image asks for SHOT_QUALITY and a SHOT_SIZES entry", () => {
    expect(component.match(/<Image\b/g)).toHaveLength(3);
    expect(component.match(/quality=\{SHOT_QUALITY\}/g)).toHaveLength(3);
    expect(component).not.toMatch(/sizes="/);
  });

  it("the phone sizes are the CSS widths: case 240, tile 86, 76 under 760", () => {
    const width = (selector: string, block = css) => Number(block.match(new RegExp(`${selector.replace(".", "\\.")} \\{[^}]*?width: (\\d+)px`))?.[1]);
    expect(width(".b-phone--case")).toBe(PHONE_CSS_WIDTH.case);
    expect(width(".b-phone--tile")).toBe(PHONE_CSS_WIDTH.tile);
    // The mobile block (board "Bento · profile · mobile"), the one that starts with `.bento-root`'s padding.
    const narrow = css.slice(css.search(/@media \(max-width: 759\.98px\) \{\s+\.bento-root \{/));
    expect(width(".b-phone--tile", narrow)).toBe(PHONE_CSS_WIDTH.tileNarrow);
    expect(SHOT_SIZES.phoneCase).toBe("240px");
    expect(SHOT_SIZES.phoneTile).toBe("(min-width: 760px) 86px, 76px");
  });

  it("the screens never ask for more than their widest drawn width (600 in the gallery, 400 on the tile)", () => {
    expect(SHOT_SIZES.figure).toMatch(/^\(min-width: 1390px\) 600px, /);
    expect(SHOT_SIZES.screen).toMatch(/^\(min-width: 1390px\) 400px, /);
  });
});

describe("DEV-03: the cms:portfolio-media guard (shell variables only)", () => {
  const guard = (command: string | undefined, env: Record<string, string>) =>
    spawnSync(process.execPath, [path.join(root, "scripts/cms-setup-guard.mjs"), ...(command ? [command] : [])], {
      env: { NODE_ENV: "test", PATH: process.env.PATH ?? "", SystemRoot: process.env.SystemRoot ?? "", ...env },
      encoding: "utf8",
    });
  const base = { DATABASE_URI_CMS: "postgres://u:p@127.0.0.1:1/x", PAYLOAD_SECRET: "s".repeat(32) };

  it("cms:setup needs only the database and the secret", () => {
    expect(guard(undefined, base).status).toBe(0);
    const r = guard(undefined, {});
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("cms:setup: set DATABASE_URI_CMS and PAYLOAD_SECRET");
  });

  it("cms:portfolio-media also needs the Blob token, unless local disk is asked for", () => {
    const r = guard("cms:portfolio-media", base);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("cms:portfolio-media: set BLOB_READ_WRITE_TOKEN");
    expect(guard("cms:portfolio-media", { ...base, BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_x_y" }).status).toBe(0);
    expect(guard("cms:portfolio-media", { ...base, CMS_LOCAL_DISK: "1" }).status).toBe(0);
    expect(guard("cms:portfolio-media", { ...base, BLOB_READ_WRITE_TOKEN: " " }).status).toBe(1);
  });

  it("prints variable names only, never values", () => {
    const r = guard("cms:portfolio-media", { ...base, PAYLOAD_SECRET: "short-secret" });
    expect(r.status).toBe(1);
    expect(r.stderr + r.stdout).not.toContain("short-secret");
    expect(r.stderr + r.stdout).not.toContain("127.0.0.1");
  });
});
