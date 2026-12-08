/* CMS-01 (plan 62 §1): Payload's admin root layout (Payload's generated template, plus the CMS-off guard). */
import config from "@payload-config";
import "@payloadcms/next/css";
import type { ServerFunctionClient } from "payload";
import { handleServerFunctions, RootLayout } from "@payloadcms/next/layouts";
import type { ReactNode } from "react";
import { cmsEnabled } from "@/cms/enabled";
import { payloadReady } from "@/cms/payloadReady";
import { importMap } from "./admin/importMap.js";

const serverFunction: ServerFunctionClient = async function (args) {
  "use server";
  return handleServerFunctions({ ...args, config, importMap });
};

const bare = (children: ReactNode) => (
  <html lang="en">
    <body>{children}</body>
  </html>
);

export default async function Layout({ children }: { children: ReactNode }) {
  // CMS off: never initialise Payload. The pages below answer 404 (the proxy already does).
  if (!cmsEnabled()) return bare(children);
  // CMS down: the page below shows the "unavailable" line (one log line per request, shared through `cache`).
  if (!(await payloadReady("admin"))) return bare(children);
  return (
    <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>
      {children}
    </RootLayout>
  );
}
