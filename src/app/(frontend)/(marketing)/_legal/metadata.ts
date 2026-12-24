import type { Metadata } from "next";
import { OG_IMAGE } from "../seo";
import type { LegalDoc } from "./legal.content";

/** LEGAL-01: title, description, canonical and share card for `/privacy` and `/terms`. */
export function legalMetadata(doc: LegalDoc): Metadata {
  const title = `${doc.title}: Get It Done`;
  return {
    title,
    description: doc.description,
    alternates: { canonical: doc.path },
    openGraph: { type: "website", url: doc.path, siteName: "Get It Done", title, description: doc.description, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title, description: doc.description, images: [OG_IMAGE.url] },
  };
}
