import type { Metadata } from "next";
import { getHomeContent } from "@/cms/load";
import { LegalView } from "../_legal/LegalView";
import { legalMetadata } from "../_legal/metadata";
import { privacy } from "../_legal/legal.content";

export const metadata: Metadata = legalMetadata(privacy);

/** LEGAL-01: the Privacy policy, in code; only the shared `header` global comes from `getHomeContent()`. */
export default async function PrivacyPage() {
  const { header } = await getHomeContent();
  return <LegalView doc={privacy} header={header} />;
}
