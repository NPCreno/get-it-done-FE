import { APIError, type Access, type CollectionConfig, type FieldAccess } from "payload";
import { isEditor } from "../access";
import { CMS_ROLES, isCmsAdmin } from "../roles";

/** ANL-01: only an admin sets or changes a role (an editor's new account starts as editor). */
const adminOnlyField: FieldAccess = ({ req }) => isCmsAdmin(req.user);

const adminOnly: Access = ({ req }) => isCmsAdmin(req.user);

/** An admin changes any account; an editor only their own, or a new password on an admin's would make them one. */
const adminOrSelf: Access = ({ req }) => {
  if (isCmsAdmin(req.user)) return true;
  return req.user?.collection === "cms-users" ? { id: { equals: req.user.id } } : false;
};

/**
 * CMS-01 (plan 62 §2): the editors. Separate from the app's users: own table, own cookie (`gid-cms-token`), no link
 * to the Nest users, the app JWT or the BFF. No public sign-up: only an editor creates another editor, and the
 * first one comes from `pnpm cms:setup` (`/admin/create-first-user` is a 404 in production).
 * ANL-01: `role` admin | editor. Admins also see Analytics (`/admin/analytics`) and set roles; at least one admin
 * always stays (the last one can't be demoted or deleted). Only an admin changes, unlocks or deletes another account.
 */
export const CmsUsers: CollectionConfig = {
  slug: "cms-users",
  labels: { singular: "Admin or editor", plural: "Admins & editors" },
  admin: { useAsTitle: "email", defaultColumns: ["email", "role"] },
  auth: {
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    tokenExpiration: 2 * 60 * 60,
    cookies: { sameSite: "Lax", secure: process.env.NODE_ENV === "production" },
  },
  hooks: {
    // No email is sent (the config's adapter drops every message), so a reset link could never arrive; refusing the
    // request also keeps a reset token out of any log. A locked-out editor is reset by an admin.
    beforeOperation: [
      ({ operation, args }) => {
        if (operation === "forgotPassword") throw new APIError("Password reset is not available.", 403);
        return args;
      },
    ],
    beforeChange: [
      async ({ operation, data, originalDoc, req }) => {
        if (operation !== "update" || originalDoc?.role !== "admin" || data?.role !== "editor") return data;
        const { totalDocs } = await req.payload.count({ collection: "cms-users", where: { role: { equals: "admin" } }, req, overrideAccess: true });
        if (totalDocs <= 1) throw new APIError("Keep at least one admin.", 400);
        return data;
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        const doc = await req.payload.findByID({ collection: "cms-users", id, req, overrideAccess: true, depth: 0 });
        if (doc?.role !== "admin") return;
        const { totalDocs } = await req.payload.count({ collection: "cms-users", where: { role: { equals: "admin" } }, req, overrideAccess: true });
        if (totalDocs <= 1) throw new APIError("Keep at least one admin.", 400);
      },
    ],
  },
  access: { read: isEditor, create: isEditor, update: adminOrSelf, delete: adminOnly, unlock: adminOnly },
  fields: [
    {
      name: "role",
      type: "select",
      required: true,
      defaultValue: "editor",
      saveToJWT: true,
      options: CMS_ROLES.map((value) => ({ value, label: value === "admin" ? "Admin" : "Editor" })),
      access: { create: adminOnlyField, update: adminOnlyField },
      admin: { position: "sidebar", description: "Admins also see Analytics and can change roles." },
    },
  ],
};
