import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { getDeveloperContent } from "@/cms/load";
import PreviewRefresh from "@/cms/PreviewRefresh";
import { ProfileView } from "@/features/developer/components/bento/ProfileView";
import { getDeveloperData } from "@/features/developer/getDeveloperData";

/** CMS-01: the profile from `getDeveloperContent()` (the CMS, or the code content). */
export async function generateMetadata(): Promise<Metadata> {
  const { profile } = getDeveloperData((await getDeveloperContent()).content);
  return {
    title: `${profile.name} · ${profile.role}`,
    description: profile.headline,
    alternates: { canonical: "/developer" },
  };
}

/** `/developer`: the Bento profile grid (boards "Bento · profile", desktop and mobile). */
export default async function DeveloperPage() {
  const [source, draft] = await Promise.all([getDeveloperContent(), draftMode()]);
  return (
    <>
      <ProfileView data={getDeveloperData(source.content)} layout={source.layout} />
      {draft.isEnabled && <PreviewRefresh />}
    </>
  );
}
