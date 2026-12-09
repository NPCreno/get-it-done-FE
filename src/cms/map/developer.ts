import type { DevExperience, DevProject, DeveloperProfile as ProfileDoc, Media } from "../../payload-types";
import type {
  DeveloperContent,
  DeveloperProfile,
  Experience,
  LaidOutTile,
  MediaImage,
  Project,
  ProjectStackGroup,
  Skill,
  SkillGroup,
  Tone,
} from "../../features/developer/types";
import { isStaticSrc } from "../staticSrc";
import type { DeveloperSource } from "../types";

/**
 * CMS-01 (plan 62 §3): Payload's portfolio documents → `DeveloperContent` and the Bento layout. Pure.
 * - Payload drafts replace `status`: a published document maps to `status: 'published'`, anything else to
 *   `'draft'` (never rendered). In draft mode (`preview`), every document maps to published, so an editor sees it.
 * - Absent optional fields stay absent (no empty strings), so the components behave exactly as with the code content.
 */

type Nullable<T> = T | null | undefined;
const opt = (v: Nullable<string>) => (v ? v : undefined);
const str = (v: Nullable<string>) => v ?? "";
const rows = <T>(list: Nullable<T[]>): T[] => list ?? [];
const values = (list: Nullable<{ value?: Nullable<string> }[]>) => rows(list).map((r) => str(r.value)).filter(Boolean);
/** Spread only when there is a value: `{...when('x', v)}`. */
const when = <K extends string, V>(key: K, v: V | undefined): { [P in K]?: V } => (v === undefined ? {} : ({ [key]: v } as { [P in K]: V }));
const nonEmpty = <T>(list: T[]) => (list.length ? list : undefined);

/** A media doc's public URL: Vercel Blob URLs as they are; local files through `/cms-media/<file>`. */
export function mediaSrc(url: Nullable<string>, filename: Nullable<string>): string | undefined {
  if (url && /^https:\/\//.test(url)) return url;
  if (filename) return `/cms-media/${encodeURIComponent(filename)}`;
  return undefined;
}

/** The 1280 px webp when it exists, else the original. */
export function toMediaImage(m: Nullable<number | Media>): MediaImage | undefined {
  if (!m || typeof m !== "object") return undefined;
  const size = m.sizes?.w1280;
  const useSize = Boolean(size?.filename && size.width && size.height);
  const src = useSize ? mediaSrc(size!.url, size!.filename) : mediaSrc(m.url, m.filename);
  const width = useSize ? size!.width! : m.width;
  const height = useSize ? size!.height! : m.height;
  if (!src || !width || !height || !m.alt) return undefined;
  return { src, alt: m.alt, ...when("caption", opt(m.caption)), width, height };
}

type MediaRow = NonNullable<NonNullable<DevProject["media"]>["images"]>[number];

/**
 * DEV-02 (plan 63 §4): one media row → `MediaImage`. The upload wins when there is one (its alt and caption from
 * Media, unless the row sets them); otherwise `staticSrc` with the row's alt, width and height. A row with
 * neither, or missing what `next/image` needs, is dropped.
 */
export function toMediaRowImage(row: MediaRow): MediaImage | undefined {
  const extra = {
    ...when("kind", row.kind ?? undefined),
    ...(row.caseOnly ? { caseOnly: true } : {}),
  };
  const alt = opt(row.alt);
  const caption = opt(row.caption);
  const upload = toMediaImage(row.image);
  if (upload) return { ...upload, ...when("alt", alt), ...when("caption", caption), ...extra };
  // The field's own rule, checked again: a stored path that isn't a `/developer/` image is never rendered.
  const src = row.staticSrc;
  if (!isStaticSrc(src) || !alt || !row.width || !row.height) return undefined;
  return { src, alt, ...when("caption", caption), width: row.width, height: row.height, ...extra };
}

export function toProfile(doc: ProfileDoc): DeveloperProfile {
  const photo = toMediaImage(doc.photo);
  const resume = opt(doc.resume?.url);
  return {
    name: str(doc.name),
    handle: str(doc.handle),
    role: str(doc.role),
    headline: str(doc.headline),
    summary: str(doc.summary),
    ...when("summaryShort", opt(doc.summaryShort)),
    location: str(doc.location),
    ...when("locationShort", opt(doc.locationShort)),
    timezone: str(doc.timezone),
    availability: {
      open: Boolean(doc.availability?.open),
      label: str(doc.availability?.label),
      ...when("labelShort", opt(doc.availability?.labelShort)),
      ...when("note", opt(doc.availability?.note)),
    },
    workingSince: doc.workingSince ?? 0,
    email: str(doc.email),
    socials: rows(doc.socials).map((s) => ({ kind: s.kind, url: str(s.url) })),
    ...when("resume", resume ? { url: resume } : undefined),
    ...when("photo", photo ? { src: photo.src, alt: photo.alt } : undefined),
  };
}

export function toExperience(doc: DevExperience): Experience {
  return {
    id: str(doc.key),
    title: str(doc.title),
    company: str(doc.company),
    ...when("type", doc.type ?? undefined),
    ...when("location", opt(doc.location)),
    start: str(doc.start),
    ...when("end", opt(doc.end)),
    highlights: values(doc.highlights),
    ...when("stack", nonEmpty(values(doc.stack))),
    order: doc.order ?? 0,
  };
}

const titleBodies = (list: Nullable<{ title?: Nullable<string>; body?: Nullable<string> }[]>) =>
  nonEmpty(rows(list).map((r) => ({ title: str(r.title), body: str(r.body) })));

export function toProject(doc: DevProject, { preview = false }: { preview?: boolean } = {}): Project {
  const images = rows(doc.media?.images).flatMap((r) => {
    const img = toMediaRowImage(r);
    return img ? [img] : [];
  });
  const links = {
    ...when("live", opt(doc.links?.live)),
    ...when("repoFrontend", opt(doc.links?.repoFrontend)),
    ...when("repoBackend", opt(doc.links?.repoBackend)),
  };
  const stack: ProjectStackGroup[] = rows(doc.stack).map((g) => ({
    group: str(g.group),
    items: values(g.items),
    ...when("note", opt(g.note)),
    ...when("owner", g.owner ?? undefined),
  }));
  const teamBody = opt(doc.team?.body);
  return {
    slug: str(doc.slug),
    fileName: str(doc.fileName),
    title: str(doc.title),
    status: preview || doc._status === "published" ? "published" : "draft",
    featured: Boolean(doc.featured),
    order: doc.order ?? 0,
    context: str(doc.context),
    role: str(doc.role),
    label: str(doc.label),
    ...when("labelShort", opt(doc.labelShort)),
    summary: str(doc.summary),
    ...when("summaryShort", opt(doc.summaryShort)),
    ...when("caseLabel", opt(doc.caseLabel)),
    ...when("lede", opt(doc.lede)),
    ...when("facts", nonEmpty(values(doc.facts))),
    ...when("frontmatter", nonEmpty(rows(doc.frontmatter).map((f) => ({ key: str(f.key), value: str(f.value) })))),
    ...when("media", doc.media?.kind && images.length ? { kind: doc.media.kind, images } : undefined),
    tags: rows(doc.tags).map((t) => ({ label: str(t.label), primary: Boolean(t.primary) })),
    ...when("links", Object.keys(links).length ? links : undefined),
    ...when("roles", nonEmpty(rows(doc.roles).map((r) => ({ who: str(r.who), did: str(r.did) })))),
    ...when("built", titleBodies(doc.built)),
    ...when("highlights", titleBodies(doc.highlights)),
    ...when("stack", nonEmpty(stack)),
    ...when("team", teamBody ? { body: teamBody, ...when("evidence", opt(doc.team?.evidence)) } : undefined),
    ...when("nextTime", nonEmpty(values(doc.nextTime))),
  };
}

export function toSkills(doc: ProfileDoc): Skill[] {
  return rows(doc.skills).map((s) => ({
    name: str(s.name),
    ...when("nameShort", opt(s.nameShort)),
    ...(s.omitShort ? { omitShort: true } : {}),
    group: s.group as SkillGroup,
    order: s.order ?? 0,
  }));
}

/** A layout row → `LaidOutTile`, or null when it can't be placed (a project tile without a slug). */
export function toTile(row: NonNullable<ProfileDoc["layout"]>[number]): LaidOutTile | null {
  const layout = {
    lg: row.lg ?? 12,
    md: row.md ?? 6,
    ...when("rows", row.rows ?? undefined),
    ...when("tone", (row.tone as Tone | null | undefined) ?? undefined),
  };
  switch (row.kind) {
    case "stack":
      return { kind: "stack", group: "frontend", layout };
    case "project":
      return row.slug ? { kind: "project", slug: row.slug, layout } : null;
    case "hero":
    case "status":
    case "experience":
    case "toolbox":
    case "education":
    case "learning":
    case "contact":
      return { kind: row.kind, layout };
    default:
      return null;
  }
}

export function toDeveloperContent(
  profile: ProfileDoc,
  projects: DevProject[],
  experiences: DevExperience[],
  { preview = false }: { preview?: boolean } = {}
): DeveloperSource {
  const content: DeveloperContent = {
    profile: toProfile(profile),
    experiences: experiences.map(toExperience),
    projects: projects.map((p) => toProject(p, { preview })),
    skills: toSkills(profile),
    education: rows(profile.education).map((e) => ({
      degree: str(e.degree),
      school: str(e.school),
      ...when("schoolShort", opt(e.schoolShort)),
      endYear: e.endYear ?? 0,
      ...when("notes", opt(e.notes)),
    })),
    learning: rows(profile.learning).map((l) => ({ label: str(l.label), order: l.order ?? 0 })),
  };
  const layout = rows(profile.layout).flatMap((r) => {
    const tile = toTile(r);
    return tile ? [tile] : [];
  });
  return { content, layout };
}
