import type { GlobalConfig } from "payload";
import { editorsOnlyGlobal } from "../access";
import { HOME_BLOCKS } from "../blocks/homeBlocks";
import { cta, linkFields, text, textarea } from "../fields";
import { previewUrl } from "../previewUrl";
import { CMS_TAGS, revalidateHooks } from "../revalidate";

/** CMS-01 (plan 62 §2): the homepage. Versions and drafts on; live preview shows `/` in draft mode. */
export const Home: GlobalConfig = {
  slug: "home",
  label: "Homepage",
  access: editorsOnlyGlobal,
  versions: { drafts: true, max: 50 },
  admin: { livePreview: { url: () => previewUrl("/") } },
  hooks: revalidateHooks(CMS_TAGS.home),
  fields: [
    { name: "layout", type: "blocks", required: true, blocks: HOME_BLOCKS },
    {
      name: "seo",
      type: "group",
      admin: { description: "The page title and description. The OG image stays code-generated." },
      fields: [text("title", false), textarea("description", false)],
    },
  ],
};

/** Board 21's header. */
export const Header: GlobalConfig = {
  slug: "header",
  access: editorsOnlyGlobal,
  hooks: revalidateHooks(CMS_TAGS.home),
  fields: [
    { name: "nav", type: "array", required: true, fields: linkFields() },
    cta("primaryCta"),
    cta("secondaryCta"),
    text("menuNote"),
  ],
};

/** The minimal footer (plan 58 §0.2). */
export const Footer: GlobalConfig = {
  slug: "footer",
  access: editorsOnlyGlobal,
  hooks: revalidateHooks(CMS_TAGS.home),
  fields: [
    text("tagline"),
    {
      name: "columns",
      type: "array",
      required: true,
      fields: [text("heading"), { name: "links", type: "array", required: true, fields: linkFields() }],
    },
    text("company"),
  ],
};
