import type { Metadata } from "next";
import { getHomeContent } from "@/cms/load";
import { LegalView } from "../_legal/LegalView";
import { legalMetadata } from "../_legal/metadata";
import { dataDeletion } from "../_legal/legal.content";

export const metadata: Metadata = legalMetadata(dataDeletion);

/** FEAT-04c: how to delete your data (Facebook Login's User Data Deletion URL), in code like /privacy. */
export default async function DataDeletionPage() {
  const { header } = await getHomeContent();
  return <LegalView doc={dataDeletion} header={header} />;
}
