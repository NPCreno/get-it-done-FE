/* CMS-01 (plan 62 §1): Payload's admin not-found view (generated template, plus the CMS-off and CMS-down guards). */
import type { Metadata } from "next";
import config from "@payload-config";
import { generatePageMetadata, NotFoundPage } from "@payloadcms/next/views";
import { cmsEnabled } from "@/cms/enabled";
import { payloadReady } from "@/cms/payloadReady";
import { importMap } from "../importMap.js";

type Args = {
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<{ [key: string]: string | string[] }>;
};

const PLAIN: Metadata = { title: "Not found", robots: { index: false } };

export const generateMetadata = async ({ params, searchParams }: Args): Promise<Metadata> =>
  cmsEnabled() && (await payloadReady("admin")) ? generatePageMetadata({ config, params, searchParams }) : PLAIN;

export default async function NotFound({ params, searchParams }: Args) {
  if (!cmsEnabled() || !(await payloadReady("admin"))) return <p>Not found</p>;
  return NotFoundPage({ config, params, searchParams, importMap });
}
