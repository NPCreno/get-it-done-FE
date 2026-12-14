import type { GlobalConfig } from "payload";
import { CODE_UPDATES_SETTINGS } from "../../features/updates/content/releases";
import { editorsOnlyGlobal } from "../access";
import { CMS_TAGS, revalidateHooks } from "../revalidate";

/**
 * UPD-01 (handover §4): what can change on `/updates` without code. No drafts: a save is live (the hook expires
 * the page's cache). Empty values fall back to the code defaults in the mapper.
 */
const d = CODE_UPDATES_SETTINGS;

export const UpdatesPageGlobal: GlobalConfig = {
  slug: "updates-page",
  label: "Updates page",
  access: editorsOnlyGlobal,
  hooks: revalidateHooks(CMS_TAGS.updatesPage),
  fields: [
    { name: "title", type: "text", defaultValue: d.title },
    { name: "intro", type: "textarea", defaultValue: d.intro, maxLength: 200 },
    { name: "showTypeFilter", type: "checkbox", defaultValue: d.showTypeFilter },
    { name: "initialCount", type: "number", min: 1, max: 20, defaultValue: d.initialCount, admin: { description: "Releases shown before Show older releases." } },
    { name: "olderStep", type: "number", min: 1, max: 20, defaultValue: d.olderStep, admin: { description: "Releases each Show older releases adds." } },
    {
      name: "seo",
      type: "group",
      admin: { description: "Empty = the title and intro above." },
      fields: [
        { name: "title", type: "text" },
        { name: "description", type: "textarea" },
      ],
    },
  ],
};
