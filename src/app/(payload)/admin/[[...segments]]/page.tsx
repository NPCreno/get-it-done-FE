/* CMS-01 (plan 62 §1): Payload's admin views (generated template, plus the CMS-off guard and the CMS-down page). */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import config from "@payload-config";
import { generatePageMetadata, RootPage } from "@payloadcms/next/views";
import { cmsEnabled } from "@/cms/enabled";
import { payloadReady } from "@/cms/payloadReady";
import { CMS_UNAVAILABLE } from "@/cms/unavailable";
import { importMap } from "../importMap.js";

type Args = {
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<{ [key: string]: string | string[] }>;
};

const NO_INDEX: Metadata = { robots: { index: false, follow: false } };

export const generateMetadata = async ({ params, searchParams }: Args): Promise<Metadata> => {
  if (!cmsEnabled()) return { title: "Not found", ...NO_INDEX };
  if (!(await payloadReady("admin"))) return { title: "CMS unavailable", ...NO_INDEX };
  return generatePageMetadata({ config, params, searchParams });
};

export default async function Page({ params, searchParams }: Args) {
  if (!cmsEnabled()) notFound();
  if (!(await payloadReady("admin"))) {
    return <p style={{ fontFamily: "system-ui, sans-serif", margin: "4rem auto", maxWidth: "32rem", padding: "0 1rem" }}>{CMS_UNAVAILABLE}</p>;
  }
  return RootPage({ config, params, searchParams, importMap });
}
