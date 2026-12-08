import type { Access } from "payload";

/**
 * CMS-01 (plan 62 principle 5): only a signed-in editor (a `cms-users` document) may read or write anything.
 * Readers never use the REST API: pages read through the Local API on the server with `overrideAccess`.
 */
export const isEditor: Access = ({ req }) => Boolean(req.user && req.user.collection === "cms-users");

export const editorsOnly = { read: isEditor, create: isEditor, update: isEditor, delete: isEditor };

/** Globals have no create or delete. */
export const editorsOnlyGlobal = { read: isEditor, update: isEditor };
