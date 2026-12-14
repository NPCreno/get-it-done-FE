import type { Access, CollectionConfig } from "payload";
import { editorsOnly, isEditor } from "../access";
import { uploadsAllowed } from "../enabled";
import { CMS_TAGS, revalidateHooks } from "../revalidate";

/**
 * CMS-01 (plan 62 §2): uploads. With `BLOB_READ_WRITE_TOKEN` the files go to Vercel Blob (public URLs, served by
 * next/image). Without it: local files in the untracked `media/` folder, and no uploads at all on Vercel (there is no
 * disk to keep them on).
 */
const createAccess: Access = uploadsAllowed() ? isEditor : () => false;

/**
 * Generated sizes. DEV-03 (plan 67 §3): pages serve the original upload (`toMediaImage`), so only `w640` (the admin
 * thumbnail) is read. `w1280` and `w1920` stay: removing them takes their columns out of the config, and the next
 * `migrate:create` would then drop those columns, a schema migration this plan doesn't need.
 */
export const MEDIA_SIZES = [640, 1280, 1920] as const;

/** DEV-03 (plan 67 §3): shown on the Media collection and on each portfolio image's upload field. */
export const MEDIA_UPLOAD_HINT = "PNG or WebP, at least 2880 px wide for desktop screens, 1170 px for phones.";

export const Media: CollectionConfig = {
  slug: "media",
  admin: { description: MEDIA_UPLOAD_HINT },
  access: { ...editorsOnly, create: createAccess },
  // A changed alt text or caption changes the portfolio tiles and the release entries (UPD-01) that show the image.
  hooks: revalidateHooks([CMS_TAGS.developer, CMS_TAGS.releases]),
  upload: {
    staticDir: "media",
    mimeTypes: ["image/png", "image/jpeg", "image/webp", "image/avif"],
    imageSizes: MEDIA_SIZES.map((width) => ({ name: `w${width}`, width, formatOptions: { format: "webp" as const, options: { quality: 82 } } })),
    adminThumbnail: "w640",
  },
  fields: [
    { name: "alt", type: "text", required: true },
    { name: "caption", type: "text" },
  ],
};
