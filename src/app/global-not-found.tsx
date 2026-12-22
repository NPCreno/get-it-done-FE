import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Button } from "@/app/components/ui/button";
import { RouteMessage } from "@/app/components/errors/RouteError";
import { ERROR_COPY } from "@/app/components/errors/errorCopy";
import { APPEARANCE_COOKIE, DEFAULT_APPEARANCE, htmlAttributes, htmlClassName, parseCookie } from "@/lib/appearance";
import { fontVariables } from "./(frontend)/fonts";
import "./(frontend)/globals.css";

export const metadata: Metadata = {
  title: `${ERROR_COPY.notFoundTitle} | Get it done`,
  robots: { index: false, follow: false },
};

/**
 * ARCH-04: a URL that matches no route. The app has two root layouts (the site and the CMS admin), so there is no
 * single layout to build a 404 from: Next serves this page directly (`experimental.globalNotFound`). It bypasses the
 * layouts, so it loads the site's styles and fonts and applies the visitor's saved appearance itself.
 */
export default async function GlobalNotFound() {
  const cookie = parseCookie((await cookies()).get(APPEARANCE_COOKIE)?.value);
  const attrs = htmlAttributes(cookie ?? DEFAULT_APPEARANCE);
  return (
    <html lang="en" className={htmlClassName(fontVariables, attrs)} {...attrs}>
      <body>
        <RouteMessage place="page" icon="missing" title={ERROR_COPY.notFoundTitle} body={ERROR_COPY.notFoundBody}>
          <Button asChild>
            <Link href="/">{ERROR_COPY.homePublic}</Link>
          </Button>
        </RouteMessage>
      </body>
    </html>
  );
}
