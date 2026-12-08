import type { Field, GlobalConfig } from "payload";
import { editorsOnlyGlobal } from "../access";
import { order, text, textarea, validUrl } from "../fields";
import { CMS_TAGS, revalidateHooks } from "../revalidate";

/**
 * CMS-01 (plan 62 §2): `DeveloperProfile` (with the `*Short` fields), the skills, education, learning and the Bento
 * layout (`LaidOutTile`). The Bento UI copy (`content/copy.ts`) stays code: it's UI text, not content.
 */
const SKILL_GROUPS = ["frontend", "backend", "database", "cms", "testing", "tools", "alsoWorkedWith"];
const TILE_KINDS = ["hero", "status", "stack", "project", "experience", "toolbox", "education", "learning", "contact"];
const TONES = ["white", "navy", "peach", "mint", "dashed"];

const span = (name: string, max: number, required = true): Field => ({ name, type: "number", required, min: 1, max });

export const DeveloperProfileGlobal: GlobalConfig = {
  slug: "developer-profile",
  label: "Developer profile",
  access: editorsOnlyGlobal,
  hooks: revalidateHooks(CMS_TAGS.developer),
  fields: [
    {
      type: "tabs",
      tabs: [
        {
          label: "Profile",
          fields: [
            text("name"),
            text("handle"),
            text("role"),
            text("headline"),
            textarea("summary"),
            textarea("summaryShort", false),
            text("location"),
            text("locationShort", false),
            text("timezone"),
            {
              name: "availability",
              type: "group",
              fields: [
                { name: "open", type: "checkbox", defaultValue: true },
                text("label"),
                text("labelShort", false),
                text("note", false),
              ],
            },
            { name: "workingSince", type: "number", required: true },
            { name: "email", type: "email", required: true },
            {
              name: "socials",
              type: "array",
              fields: [
                { name: "kind", type: "select", required: true, options: ["github", "linkedin"] },
                { name: "url", type: "text", required: true, validate: validUrl },
              ],
            },
            { name: "resume", type: "group", fields: [{ name: "url", type: "text", validate: validUrl }] },
            { name: "photo", type: "upload", relationTo: "media" },
          ],
        },
        {
          label: "Skills and learning",
          fields: [
            {
              name: "skills",
              type: "array",
              fields: [
                text("name"),
                text("nameShort", false),
                { name: "omitShort", type: "checkbox", defaultValue: false },
                { name: "group", type: "select", required: true, options: SKILL_GROUPS },
                order(),
              ],
            },
            {
              name: "education",
              type: "array",
              fields: [text("degree"), text("school"), text("schoolShort", false), { name: "endYear", type: "number", required: true }, text("notes", false)],
            },
            { name: "learning", type: "array", fields: [text("label"), order()] },
          ],
        },
        {
          label: "Bento layout",
          description: "Order = placement = tab order at every width. A tile with no data, or a draft project, is skipped.",
          fields: [
            {
              name: "layout",
              type: "array",
              fields: [
                { name: "kind", type: "select", required: true, options: TILE_KINDS },
                { name: "group", type: "select", options: ["frontend"], admin: { condition: (_, s) => s?.kind === "stack" } },
                { name: "slug", type: "text", admin: { condition: (_, s) => s?.kind === "project" } },
                span("lg", 12),
                span("md", 6),
                span("rows", 4, false),
                { name: "tone", type: "select", options: TONES },
              ],
            },
          ],
        },
      ],
    },
  ],
};
