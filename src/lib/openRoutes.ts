/**
 * Routes open to everyone, signed in or not. Unlike `publicRoutes` in the middleware they never
 * redirect a signed-in user and never touch cookies. Pure, so it can be tested without Next.
 * RD-6: `/pricing`, and the metadata routes crawlers and link previews fetch signed out (robots.txt, the
 * sitemap and the OG image), or the middleware would send them to /login.
 * DEV-01c (plan 60): `/developer` and its case studies (a prefix), for recruiters signed in or not.
 */
export const openRoutes = ["/demo", "/pricing", "/robots.txt", "/sitemap.xml", "/opengraph-image", "/developer"] as const;

/** `/demo` and `/demo/x` are open; `/demonstration` and `/dashboard` are not. */
export function isOpenRoute(pathname: string): boolean {
  return openRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}
