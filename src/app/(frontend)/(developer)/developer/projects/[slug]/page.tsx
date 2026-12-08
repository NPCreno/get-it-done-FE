import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import { getDeveloperContent } from "@/cms/load";
import PreviewRefresh from "@/cms/PreviewRefresh";
import { CaseStudy } from "@/features/developer/components/bento/CaseStudy";
import { findProject, getDeveloperData, projectPath } from "@/features/developer/getDeveloperData";

type Params = { params: Promise<{ slug: string }> };

/**
 * Published projects only: a draft or unknown slug is a 404 (HC-Build §1). CMS-01 (plan 62 §3) decision:
 * `dynamicParams = true`, so a project published in the CMS gets its page without a redeploy. The page reads the
 * published list on every request and calls `notFound()` for anything else, so unknown and draft slugs still 404.
 * No `generateStaticParams`: the route is dynamic anyway (the root layout reads a cookie), and the build never
 * reads the CMS.
 */
export const dynamicParams = true;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const data = getDeveloperData((await getDeveloperContent()).content);
  const project = findProject(data, slug);
  if (!project) return {};
  return {
    title: `${project.title} · ${data.profile.name}`,
    description: project.lede ?? project.summary,
    alternates: { canonical: projectPath(project.slug) },
  };
}

/** `/developer/projects/[slug]`: the case study (board "Bento · project case study"). */
export default async function ProjectPage({ params }: Params) {
  const { slug } = await params;
  const [source, draft] = await Promise.all([getDeveloperContent(), draftMode()]);
  const data = getDeveloperData(source.content);
  const project = findProject(data, slug);
  if (!project) notFound();
  return (
    <>
      <CaseStudy project={project} data={data} />
      {draft.isEnabled && <PreviewRefresh />}
    </>
  );
}
