import type { Metadata } from "next";
import { getHomeContent } from "@/cms/load";
import { OG_IMAGE } from "../seo";
import { PricingView } from "./PricingView";

const TITLE = "Pricing: Get It Done";
const DESCRIPTION = "Get It Done is free. Every feature, no card, no trial.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/pricing" },
  openGraph: { type: "website", url: "/pricing", siteName: "Get It Done", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE.url] },
};

/** RD-6: /pricing stays in code (plan 62 scope); only the shared `header` global comes from `getHomeContent()`. */
export default async function PricingPage() {
  const { header } = await getHomeContent();
  return <PricingView header={header} />;
}
