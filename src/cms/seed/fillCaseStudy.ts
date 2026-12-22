import type { DevProject } from "../../payload-types";
import type { DeveloperSource } from "../types";
import type { Data } from "./toDocs";

/** DEV-04: the project whose case study gained "What I built" and "Technical highlights" (the v1.9.x work). */
export const CASE_STUDY_SLUG = "get-it-done";

export type LatestCaseStudy = { id: number | string; _status?: string | null; built?: DevProject["built"]; highlights?: DevProject["highlights"] };

export type FillCaseStudyApi = {
  findLatest: (slug: string) => Promise<LatestCaseStudy | undefined>;
  /** `draft: true` saves a draft version only; `false` saves and publishes. */
  update: (id: LatestCaseStudy["id"], data: Pick<Data<DevProject>, "built" | "highlights">, opts: { draft: boolean }) => Promise<void>;
};

/**
 * Copies Get It Done's `built` and `highlights` from `source` into the CMS, only where the latest version has
 * neither, so an editor's copy is never replaced. Idempotent. Like `fillPortfolioMedia`: a published latest version
 * is saved published, a newer draft gets the copy in that draft only. Returns whether it wrote.
 */
export async function fillCaseStudyCopy(api: FillCaseStudyApi, source: DeveloperSource): Promise<boolean> {
  const project = source.content.projects.find((p) => p.slug === CASE_STUDY_SLUG);
  if (!project || (!project.built?.length && !project.highlights?.length)) return false;
  const doc = await api.findLatest(CASE_STUDY_SLUG);
  if (!doc || doc.built?.length || doc.highlights?.length) return false;
  await api.update(
    doc.id,
    { built: project.built?.map((b) => ({ ...b })), highlights: project.highlights?.map((h) => ({ ...h })) },
    { draft: doc._status !== "published" }
  );
  return true;
}
