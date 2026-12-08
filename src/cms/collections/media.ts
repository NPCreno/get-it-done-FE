import type { Access, CollectionConfig } from "payload";
import { editorsOnly, isEditor } from "../access";
import { blobEnabled } from "../enabled";
import { CMS_TAGS, revalidateHooks } from "../revalidate";

/**
 * CMS-01 (plan 62 §2): uploads. With `BLOB_READ_WRITE_TOKEN` the files go to Vercel Blob (public URLs, served by
 * next/image). Without it: local files in the untracked `media/` folder in development, and no uploads at all in
 * production (there is no disk to keep them on).
 */
const uploadsAllowed = blobEnabled() || process.env.NODE_ENV !== "production";
const createAccess: Access = uploadsAllowed ? isEditor : () => false;

export const MEDIA_SIZES = [640, 1280, 1920] as const;

export const Media: CollectionConfig = {
  slug: "media",
  access: { ...editorsOnly, create: createAccess },
  // A changed alt text or caption changes the portfolio tiles that show the image.
  hooks: revalidateHooks(CMS_TAGS.developer),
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
