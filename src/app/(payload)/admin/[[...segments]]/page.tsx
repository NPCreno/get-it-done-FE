/* CMS-01 (plan 62 §1): Payload's admin views (generated template, plus the CMS-off guard). */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import config from "@payload-config";
import { generatePageMetadata, RootPage } from "@payloadcms/next/views";
import { cmsEnabled } from "@/cms/enabled";
import { importMap } from "../importMap.js";

type Args = {
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<{ [key: string]: string | string[] }>;
};

export const generateMetadata = async ({ params, searchParams }: Args): Promise<Metadata> =>
  cmsEnabled() ? generatePageMetadata({ config, params, searchParams }) : { title: "Not found", robots: { index: false } };

export default function Page({ params, searchParams }: Args) {
  if (!cmsEnabled()) notFound();
  return RootPage({ config, params, searchParams, importMap });
}
