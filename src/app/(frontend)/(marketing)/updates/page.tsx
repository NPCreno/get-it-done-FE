import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { getHomeContent, getUpdatesContent } from "@/cms/load";
import PreviewRefresh from "@/cms/PreviewRefresh";
import { parseTypeParam } from "@/features/updates/select";
import { OG_IMAGE } from "../seo";
import { UpdatesPage } from "./_components/UpdatesPage";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getUpdatesContent();
  const title = settings.seo?.title || `${settings.title}: Get It Done`;
  const description = settings.seo?.description || settings.intro;
  return {
    title,
    description,
    alternates: { canonical: "/updates" },
    openGraph: { type: "website", url: "/updates", siteName: "Get It Done", title, description, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
  };
}

/** UPD-01: `/updates`, every published release, newest first. `?type=` filters the change rows. */
export default async function Updates({ searchParams }: Props) {
  const [content, home, draft, params] = await Promise.all([getUpdatesContent(), getHomeContent(), draftMode(), searchParams]);
  return (
    <>
      <UpdatesPage content={content} header={home.header} type={parseTypeParam(params.type)} showAll={draft.isEnabled} />
      {draft.isEnabled && <PreviewRefresh />}
    </>
  );
}
