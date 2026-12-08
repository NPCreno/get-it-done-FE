import { APIError, type CollectionConfig } from "payload";
import { isEditor } from "../access";

/**
 * CMS-01 (plan 62 §2): the editors. Separate from the app's users: own table, own cookie (`gid-cms-token`), no link
 * to the Nest users, the app JWT or the BFF. No public sign-up: only an editor creates another editor, and the
 * first one comes from `pnpm cms:setup` (`/admin/create-first-user` is a 404 in production).
 */
export const CmsUsers: CollectionConfig = {
  slug: "cms-users",
  labels: { singular: "Editor", plural: "Editors" },
  admin: { useAsTitle: "email" },
  auth: {
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    tokenExpiration: 2 * 60 * 60,
    cookies: { sameSite: "Lax", secure: process.env.NODE_ENV === "production" },
  },
  hooks: {
    // No email is sent (the config's adapter drops every message), so a reset link could never arrive; refusing the
    // request also keeps a reset token out of any log. A locked-out editor is reset by another editor.
    beforeOperation: [
      ({ operation, args }) => {
        if (operation === "forgotPassword") throw new APIError("Password reset is not available.", 403);
        return args;
      },
    ],
  },
  access: { read: isEditor, create: isEditor, update: isEditor, delete: isEditor, unlock: isEditor },
  fields: [],
};
