/* CMS-01 (plan 62 §1): Payload's admin root layout (Payload's generated template, plus the CMS-off guard). */
import config from "@payload-config";
import "@payloadcms/next/css";
import type { ServerFunctionClient } from "payload";
import { handleServerFunctions, RootLayout } from "@payloadcms/next/layouts";
import type { ReactNode } from "react";
import { cmsEnabled } from "@/cms/enabled";
import { importMap } from "./admin/importMap.js";

const serverFunction: ServerFunctionClient = async function (args) {
  "use server";
  return handleServerFunctions({ ...args, config, importMap });
};

export default function Layout({ children }: { children: ReactNode }) {
  // CMS off: never initialise Payload. The pages below answer 404 (the proxy already does).
  if (!cmsEnabled()) {
    return (
      <html lang="en">
        <body>{children}</body>
      </html>
    );
  }
  return (
    <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>
      {children}
    </RootLayout>
  );
}
