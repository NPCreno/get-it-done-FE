import { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { FormProvider } from "../context/FormProvider";
import { QueryProvider } from "../providers/QueryProvider";
import AppearanceSync from "../components/AppearanceSync";
import WebVitals from "../components/WebVitalsLazy";
import RefCapture from "../components/analytics/RefCapture";
import { fontVariables } from "./fonts";
import { siteUrl } from "@/lib/siteUrl";
import { NONCE_HEADER } from "@/lib/csp";
import { APPEARANCE_COOKIE, DEFAULT_APPEARANCE, htmlAttributes, htmlClassName, NO_FLASH_SCRIPT, parseCookie } from "@/lib/appearance";
import "./globals.css";

export const metadata = {
  // RD-6: absolute URLs for the OG image, canonical links, robots and the sitemap.
  metadataBase: siteUrl(),
  title: "Get it done",
  icons: "/get-it-done-icon.ico",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // RD-1 no flash: the last appearance chosen on this browser, so the first frame is already right.
  const cookie = parseCookie((await cookies()).get(APPEARANCE_COOKIE)?.value);
  const attrs = htmlAttributes(cookie ?? DEFAULT_APPEARANCE);
  // SEC-10: the request's CSP nonce (set by the proxy), so the inline script may run.
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  return (
    // suppressHydrationWarning: the inline script may correct data-mode (System) before React hydrates.
    <html lang="en" className={htmlClassName(fontVariables, attrs)} suppressHydrationWarning {...attrs}>
      <head>
        {/* Resolves System from the device before first paint. SEC-10: carries the CSP nonce (browsers hide the
            attribute after load, hence suppressHydrationWarning). */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: NO_FLASH_SCRIPT }} />
      </head>
      <body>
        {/* PERF-03: Core Web Vitals from real visits, to the server log. */}
        <WebVitals />
        {/* ANL-01: a campaign tag for signup counts (localStorage, the tag only). */}
        <RefCapture />
        <FormProvider>
          <AppearanceSync initialCookie={cookie}>
            <QueryProvider>{children}</QueryProvider>
          </AppearanceSync>
        </FormProvider>
      </body>
    </html>
  );
}
