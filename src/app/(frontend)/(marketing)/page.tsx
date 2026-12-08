import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { getHomeContent } from "@/cms/load";
import PreviewRefresh from "@/cms/PreviewRefresh";
import { HomeView } from "./HomeView";
import { homeSeo } from "./home.content";
import { OG_IMAGE } from "./seo";

/** CMS-01: the title and description come from `home.seo`, else today's code text. */
export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getHomeContent();
  const title = seo?.title || homeSeo.title;
  const description = seo?.description || homeSeo.description;
  return {
    title,
    description,
    alternates: { canonical: "/" },
    openGraph: { type: "website", url: "/", siteName: "Get It Done", title, description, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
  };
}

/** A signed-in visitor never sees it: the proxy sends them to /dashboard (except an editor in draft mode). */
export default async function HomePage() {
  const [content, draft] = await Promise.all([getHomeContent(), draftMode()]);
  return (
    <>
      <HomeView content={content} />
      {draft.isEnabled && <PreviewRefresh />}
    </>
  );
}
