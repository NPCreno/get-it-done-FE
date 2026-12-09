import type { CollectionConfig, Field } from "payload";
import { editorsOnly } from "../access";
import { order, stringList, text, textarea, validUrl } from "../fields";
import { previewUrl } from "../previewUrl";
import { CMS_TAGS, revalidateHooks } from "../revalidate";
import { validStaticSrc } from "../staticSrc";
import { MEDIA_UPLOAD_HINT } from "./media";

/**
 * CMS-01 (plan 62 §2): the portfolio's projects and experiences, field for field `Project` and `Experience` in
 * `features/developer/types.ts`. Lists of strings are rows of `{ value }`.
 */

const url = (name: string): Field => ({ name, type: "text", validate: validUrl });
const titleBody = (name: string): Field => ({ name, type: "array", fields: [text("title"), textarea("body")] });

/** Payload drafts replace `status`: published = `status: 'published'`; anything else is a draft and never rendered. */
export const DevProjects: CollectionConfig = {
  slug: "dev-projects",
  labels: { singular: "Project", plural: "Projects" },
  access: editorsOnly,
  defaultSort: "order",
  versions: { drafts: true, maxPerDoc: 50 },
  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "slug", "order", "_status"],
    livePreview: { url: ({ data }) => previewUrl(`/developer/projects/${String((data as { slug?: string })?.slug ?? "")}`) },
  },
  // A project also changes the sitemap.
  hooks: revalidateHooks(CMS_TAGS.developer, { sitemap: true }),
  fields: [
    {
      name: "slug",
      type: "text",
      required: true,
      unique: true,
      index: true,
      validate: (v: unknown) => (typeof v === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v) ? true : "Lowercase words joined by hyphens."),
    },
    text("title"),
    text("fileName"),
    { name: "featured", type: "checkbox", defaultValue: false },
    order(),
    text("context"),
    text("role"),
    text("label"),
    text("labelShort", false),
    textarea("summary"),
    textarea("summaryShort", false),
    text("caseLabel", false),
    textarea("lede", false),
    stringList("facts"),
    { name: "frontmatter", type: "array", fields: [text("key"), text("value")] },
    {
      name: "media",
      type: "group",
      admin: {
        description:
          "Screenshots. Each row is an upload, or a static file under /developer/ (DEV-02). An upload wins; its alt text and caption come from Media unless set here.",
      },
      fields: [
        { name: "kind", type: "select", options: ["screen", "phones"] },
        {
          name: "images",
          type: "array",
          fields: [
            { name: "image", type: "upload", relationTo: "media", admin: { description: MEDIA_UPLOAD_HINT } },
            {
              name: "staticSrc",
              type: "text",
              validate: validStaticSrc,
              admin: { description: "A file in public/developer/, e.g. /developer/get-it-done/cover.webp. Used when there is no upload." },
            },
            text("alt", false),
            text("caption", false),
            { name: "width", type: "number", min: 1 },
            { name: "height", type: "number", min: 1 },
            { name: "kind", type: "select", options: ["screen", "phone"], admin: { description: "Empty = the project's kind." } },
            { name: "caseOnly", type: "checkbox", defaultValue: false, admin: { description: "Case study only, not on the profile tile." } },
          ],
        },
      ],
    },
    { name: "tags", type: "array", required: true, fields: [text("label"), { name: "primary", type: "checkbox", defaultValue: true }] },
    { name: "links", type: "group", fields: [url("live"), url("repoFrontend"), url("repoBackend")] },
    { name: "roles", type: "array", fields: [text("who"), text("did")] },
    titleBody("built"),
    titleBody("highlights"),
    {
      name: "stack",
      type: "array",
      fields: [
        text("group"),
        stringList("items", true),
        text("note", false),
        { name: "owner", type: "select", options: ["me", "teammate"] },
      ],
    },
    { name: "team", type: "group", fields: [textarea("body", false), text("evidence", false)] },
    stringList("nextTime"),
  ],
};

export const DevExperiences: CollectionConfig = {
  slug: "dev-experiences",
  labels: { singular: "Experience", plural: "Experiences" },
  access: editorsOnly,
  defaultSort: "order",
  admin: { useAsTitle: "company", defaultColumns: ["company", "title", "start", "order"] },
  hooks: revalidateHooks(CMS_TAGS.developer),
  fields: [
    text("key", true, { unique: true, admin: { description: "A stable id, e.g. `webee`." } }),
    text("title"),
    text("company"),
    { name: "type", type: "select", options: ["full-time", "contract", "internship", "freelance"] },
    text("location", false),
    text("start", true, { validate: monthOrEmpty(true) }),
    text("end", false, { validate: monthOrEmpty(false) }),
    stringList("highlights", true),
    stringList("stack"),
    order(),
  ],
};

/** 'YYYY-MM'. */
function monthOrEmpty(required: boolean) {
  return (v: unknown) => {
    if (v === undefined || v === null || v === "") return required ? "This field is required." : true;
    return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? true : "Use YYYY-MM.";
  };
}
