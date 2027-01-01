import { describe, expect, it } from "vitest";
import { CmsUsers } from "../collections/cmsUsers";
import { CMS_ROLES, isCmsAdmin } from "../roles";

describe("CMS roles (ANL-01)", () => {
  it("only a cms-users admin is an admin", () => {
    expect(isCmsAdmin({ collection: "cms-users", role: "admin" })).toBe(true);
    expect(isCmsAdmin({ collection: "cms-users", role: "editor" })).toBe(false);
    expect(isCmsAdmin({ collection: "users", role: "admin" })).toBe(false);
    expect(isCmsAdmin(null)).toBe(false);
    expect(isCmsAdmin("admin")).toBe(false);
  });

  it("role is a required admin|editor select, default editor, in the JWT, set by admins only", () => {
    const role = CmsUsers.fields.find((f) => "name" in f && f.name === "role");
    expect(role).toMatchObject({ type: "select", required: true, defaultValue: "editor", saveToJWT: true });
    const opts = (role as { options: { value: string }[] }).options.map((o) => o.value);
    expect(opts).toEqual([...CMS_ROLES]);
    const access = (role as { access: { create: (a: unknown) => boolean; update: (a: unknown) => boolean } }).access;
    const as = (r: string) => ({ req: { user: { collection: "cms-users", role: r } } });
    expect(access.update(as("admin"))).toBe(true);
    expect(access.update(as("editor"))).toBe(false);
    expect(access.create(as("editor"))).toBe(false);
  });

  it("an editor changes only their own account; deleting and unlocking are for admins", () => {
    const access = CmsUsers.access as Record<string, (a: unknown) => unknown>;
    const as = (role: string, collection = "cms-users") => ({ req: { user: { id: 7, collection, role } } });
    expect(access.update(as("admin"))).toBe(true);
    expect(access.update(as("editor"))).toEqual({ id: { equals: 7 } });
    expect(access.update(as("admin", "users"))).toBe(false);
    expect(access.update({ req: { user: null } })).toBe(false);
    for (const op of ["delete", "unlock"]) {
      expect(access[op](as("admin"))).toBe(true);
      expect(access[op](as("editor"))).toBe(false);
      expect(access[op]({ req: { user: null } })).toBe(false);
    }
  });
});
