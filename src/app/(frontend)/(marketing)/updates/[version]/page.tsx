import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import { getHomeContent, getUpdatesContent } from "@/cms/load";
import PreviewRefresh from "@/cms/PreviewRefresh";
import { isVersion, parseTypeParam, releaseDescription, updatesPath } from "@/features/updates/select";
import { OG_IMAGE } from "../../seo";
import { UpdatesPage } from "../_components/UpdatesPage";

type Props = {
  params: Promise<{ version: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * UPD-01: `/updates/1.8.0` is the same page, scrolled to that release (handover §5). Like the developer case studies
 * (CMS-01), `dynamicParams = true` and no `generateStaticParams`: a release published in the CMS gets its URL with
 * no redeploy, and an unknown or draft version is a 404.
 */
export const dynamicParams = true;

async function findRelease(version: string) {
  if (!isVersion(version)) return undefined;
  const content = await getUpdatesContent();
  return { content, release: content.releases.find((r) => r.version === version) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { version } = await params;
  const found = await findRelease(version);
  if (!found?.release) return {};
  const { release } = found;
  const title = `Get It Done ${release.version}: ${release.headline}`;
  const description = releaseDescription(release);
  const url = updatesPath(release.version);
  const image = release.cover ? { url: release.cover.src, width: release.cover.width, height: release.cover.height, alt: release.cover.alt } : OG_IMAGE;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", url, siteName: "Get It Done", title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function UpdatesRelease({ params, searchParams }: Props) {
  const [{ version }, query] = await Promise.all([params, searchParams]);
  const found = await findRelease(version);
  if (!found?.release) notFound();
  const [home, draft] = await Promise.all([getHomeContent(), draftMode()]);
  return (
    <>
      <UpdatesPage content={found.content} header={home.header} type={parseTypeParam(query.type)} focusVersion={found.release.version} showAll={draft.isEnabled} />
      {draft.isEnabled && <PreviewRefresh />}
    </>
  );
}
