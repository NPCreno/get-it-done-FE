"use client";
import { useState } from "react";
import RouteError from "@/app/components/errors/RouteError";
import { ERROR_COPY } from "@/app/components/errors/errorCopy";
import { APPEARANCE_COOKIE, DEFAULT_APPEARANCE, htmlAttributes, htmlClassName, parseCookie } from "@/lib/appearance";
import { fontVariables } from "./(frontend)/fonts";
import "./(frontend)/globals.css";

/** The last appearance chosen on this browser (the cookie the root layout reads), or Classic light. */
function readAppearance() {
  if (typeof document === "undefined") return { appearance: DEFAULT_APPEARANCE, prefersDark: false };
  const raw = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${APPEARANCE_COOKIE}=`))
    ?.slice(APPEARANCE_COOKIE.length + 1);
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  return { appearance: parseCookie(raw ? decodeURIComponent(raw) : null) ?? DEFAULT_APPEARANCE, prefersDark };
}

/**
 * ARCH-04: the last resort, when a root layout itself fails (the site's or the CMS admin's). It replaces the root
 * layout, so it draws its own <html> and <body>, loads the site's styles and fonts, and applies the visitor's theme.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const [attrs] = useState(() => {
    const { appearance, prefersDark } = readAppearance();
    return htmlAttributes(appearance, prefersDark);
  });
  return (
    <html lang="en" className={htmlClassName(fontVariables, attrs)} suppressHydrationWarning {...attrs}>
      <body>
        <title>{`${ERROR_COPY.title} | Get it done`}</title>
        <RouteError error={error} retry={retry} place="page" homeHref="/" homeLabel={ERROR_COPY.homePublic} />
      </body>
    </html>
  );
}
