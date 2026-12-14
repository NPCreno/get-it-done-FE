import type { ChangeArea, ChangeSide, ChangeType, ReleaseType } from "./types";

/** UPD-01: the words shown for each select value (the CMS options use the same labels). */

export const CHANGE_TYPE_LABELS: Record<ChangeType, string> = {
  new: "New",
  improved: "Improved",
  fixed: "Fixed",
  security: "Security",
  removed: "Removed",
};

export const CHANGE_AREA_LABELS: Record<ChangeArea, string> = {
  tasks: "Tasks",
  projects: "Projects",
  today: "Today",
  "my-month": "My month",
  chat: "Chat",
  account: "Account and sign-in",
  settings: "Settings",
  homepage: "Homepage and portfolio",
  other: "Other",
};

export const CHANGE_SIDE_LABELS: Record<ChangeSide, string> = { app: "App", server: "Server", both: "App and server" };

export const RELEASE_TYPE_LABELS: Record<ReleaseType, string> = { major: "Major", minor: "Minor", patch: "Patch", hotfix: "Hotfix" };

/** Payload select options from a label map, in the map's order. */
export const optionsOf = <K extends string>(labels: Record<K, string>) =>
  (Object.entries(labels) as [K, string][]).map(([value, label]) => ({ value, label }));
