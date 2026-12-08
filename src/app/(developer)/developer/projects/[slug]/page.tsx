import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseStudy } from "@/features/developer/components/bento/CaseStudy";
import { findProject, getDeveloperData, projectPath, publishedProjectSlugs } from "@/features/developer/getDeveloperData";

type Params = { params: Promise<{ slug: string }> };

/** Published projects only: a draft or unknown slug is a 404 (HC-Build §1). */
export const dynamicParams = false;

export function generateStaticParams() {
  return publishedProjectSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const data = getDeveloperData();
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
  const data = getDeveloperData();
  const project = findProject(data, slug);
  if (!project) notFound();
  return <CaseStudy project={project} data={data} />;
}
