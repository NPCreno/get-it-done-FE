import type { CollectionConfig, Field, Validate } from "payload";
import { CHANGE_AREA_LABELS, CHANGE_SIDE_LABELS, CHANGE_TYPE_LABELS, RELEASE_TYPE_LABELS, optionsOf } from "../../features/updates/labels";
import { VERSION_RE, isReleaseLinkUrl } from "../../features/updates/select";
import { editorsOnly } from "../access";
import { previewUrl } from "../previewUrl";
import { CMS_TAGS, revalidateHooks } from "../revalidate";

/**
 * UPD-01 (handover §4): the release history behind `/updates`. Payload drafts replace a status field: only
 * `_status: 'published'` is ever rendered. Like every CMS-01 collection, nothing is readable by the public:
 * the pages read published releases through the Local API with `overrideAccess` (src/cms/load.ts).
 */

const validVersion: Validate = (value: unknown) =>
  typeof value === "string" && VERSION_RE.test(value) ? true : "Use x.y.z, for example 1.8.0.";

const validLinkUrl: Validate = (value: unknown) =>
  value === undefined || value === null || value === "" || isReleaseLinkUrl(value) ? true : "Use a path starting with / or an https:// URL.";

const image = (name: string): Field => ({
  name,
  type: "upload",
  relationTo: "media",
  admin: { description: "Optional. Its alt text comes from Media." },
});

const changeFields: Field[] = [
  { name: "type", type: "select", required: true, options: optionsOf(CHANGE_TYPE_LABELS) },
  { name: "area", type: "select", required: true, options: optionsOf(CHANGE_AREA_LABELS) },
  { name: "side", type: "select", options: optionsOf(CHANGE_SIDE_LABELS) },
  { name: "text", type: "text", required: true, maxLength: 160, admin: { description: "One line." } },
  { name: "details", type: "textarea", maxLength: 500, admin: { description: "Optional, plain text. Line breaks are kept." } },
  image("image"),
  {
    name: "link",
    type: "group",
    fields: [
      { name: "url", type: "text", validate: validLinkUrl },
      { name: "label", type: "text", defaultValue: "Learn more" },
    ],
  },
];

export const Releases: CollectionConfig = {
  slug: "releases",
  labels: { singular: "Release", plural: "Releases" },
  access: editorsOnly,
  defaultSort: "-releaseDate",
  versions: { drafts: true, maxPerDoc: 50 },
  admin: {
    useAsTitle: "version",
    defaultColumns: ["version", "releaseDate", "releaseType", "headline", "_status"],
    description: "The release history on /updates. Only published releases show; keep each one to a few changes.",
    livePreview: { url: ({ data }) => previewUrl(`/updates/${String((data as { version?: string })?.version ?? "")}`) },
  },
  // A release also changes the sitemap.
  hooks: revalidateHooks(CMS_TAGS.releases, { sitemap: true }),
  fields: [
    {
      name: "version",
      type: "text",
      required: true,
      unique: true,
      index: true,
      validate: validVersion,
      admin: { description: "Becomes /updates/x.y.z" },
    },
    {
      name: "releaseDate",
      type: "date",
      required: true,
      admin: { date: { pickerAppearance: "dayOnly", displayFormat: "MMM d, yyyy" } },
    },
    { name: "releaseType", type: "select", required: true, defaultValue: "minor", options: optionsOf(RELEASE_TYPE_LABELS) },
    { name: "headline", type: "text", required: true, maxLength: 120 },
    { name: "summary", type: "textarea", maxLength: 280 },
    image("cover"),
    {
      name: "highlights",
      type: "array",
      maxRows: 3,
      admin: { initCollapsed: true, description: "Optional, up to 3." },
      fields: [
        { name: "title", type: "text", required: true, maxLength: 60 },
        { name: "text", type: "textarea", required: true, maxLength: 160 },
        image("image"),
      ],
    },
    {
      name: "changes",
      type: "array",
      required: true,
      minRows: 1,
      admin: { initCollapsed: true, description: "Shown grouped by type (New, Improved, Fixed, Security, Removed), in this order inside a group." },
      fields: changeFields,
    },
    {
      name: "knownIssues",
      type: "array",
      admin: { initCollapsed: true },
      fields: [{ name: "text", type: "text", required: true, maxLength: 160 }],
    },
  ],
};
