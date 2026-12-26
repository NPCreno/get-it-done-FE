import Link from "next/link";
import { isCmsAdmin } from "@/cms/roles";

/**
 * ANL-01: an "Analytics" link in the CMS sidebar, for admins only. A server component: Payload passes the session
 * `user` to `afterNavLinks`. The page checks again on the server.
 */
export function AnalyticsNavLink({ user }: { user?: unknown }) {
  if (!isCmsAdmin(user)) return null;
  return (
    <Link className="nav__link" href="/admin/analytics" style={{ display: "block", padding: "4px 0" }}>
      <span className="nav__link-label">Analytics</span>
    </Link>
  );
}
