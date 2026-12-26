/**
 * ANL-01: CMS roles. An admin is a `cms-users` document with role `admin`; editors only edit content. Analytics
 * (`/admin/analytics`) and its data are for admins only, checked on the server from Payload's own session.
 */
export const CMS_ROLES = ["admin", "editor"] as const;
export type CmsRole = (typeof CMS_ROLES)[number];

export function isCmsAdmin(user: unknown): boolean {
  if (typeof user !== "object" || user === null) return false;
  const u = user as { collection?: unknown; role?: unknown };
  return u.collection === "cms-users" && u.role === "admin";
}
