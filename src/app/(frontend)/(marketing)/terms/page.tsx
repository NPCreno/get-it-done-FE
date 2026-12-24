import type { Metadata } from "next";
import { getHomeContent } from "@/cms/load";
import { LegalView } from "../_legal/LegalView";
import { legalMetadata } from "../_legal/metadata";
import { terms } from "../_legal/legal.content";

export const metadata: Metadata = legalMetadata(terms);

/** LEGAL-01: the Terms of use, in code; only the shared `header` global comes from `getHomeContent()`. */
export default async function TermsPage() {
  const { header } = await getHomeContent();
  return <LegalView doc={terms} header={header} />;
}
