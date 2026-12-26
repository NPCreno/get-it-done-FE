/**
 * Routes open to everyone, signed in or not. Unlike `publicRoutes` in the middleware they never
 * redirect a signed-in user and never touch cookies. Pure, so it can be tested without Next.
 * RD-6: `/pricing`, and the metadata routes crawlers and link previews fetch signed out (robots.txt, the
 * sitemap and the OG image), or the middleware would send them to /login.
 * DEV-01c (plan 60): `/developer` and its case studies (a prefix), for recruiters signed in or not.
 * FEAT-02 (plan 69b): `/reset-password`, the email link's page. Open, not public: a signed-in visitor must not be
 * redirected, because a redirect keeps the `#token` fragment and would carry it to `/dashboard`.
 * UPD-01: `/updates` and each `/updates/x.y.z` (a prefix), the public release history.
 * FEAT-13: `/verify-email`, the confirmation email's page. Open for the same reason as `/reset-password`, and
 * because the link may be opened signed out, on another device.
 * LEGAL-01: `/privacy` and `/terms` (FEAT-04c: `/data-deletion`), readable signed in or not (sign-in providers link to them).
 * FEAT-04b: `/auth/callback/<provider>`, where Google or Discord send the browser back. Open, not public: a
 * signed-in visitor connecting an account from Settings must reach it, and the `?code=` must not be redirected on.
 */
export const openRoutes = ["/demo", "/pricing", "/robots.txt", "/sitemap.xml", "/opengraph-image", "/developer", "/reset-password", "/updates", "/verify-email", "/privacy", "/terms", "/data-deletion", "/auth/callback"] as const;

/** `/demo` and `/demo/x` are open; `/demonstration` and `/dashboard` are not. */
export function isOpenRoute(pathname: string): boolean {
  return openRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}
