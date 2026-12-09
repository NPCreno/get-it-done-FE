import type { DevExperience, DevProject, DeveloperProfile as ProfileDoc, Footer, Header, Home } from "../../payload-types";
import type { HomeBlock } from "../../app/(frontend)/(marketing)/home.content";
import type { ProjectMedia } from "../../features/developer/types";
import type { DeveloperSource, HomeContent } from "../types";

/**
 * CMS-01 (plan 62 §4): the code content → Payload document data, for the seed migration. The inverse of the
 * mappers in `../map`: mapping the result back gives the original content (pinned by a round-trip test).
 * Project media becomes `staticSrc` rows (DEV-02): the files are in `public/developer/`, no upload.
 */

/** A document's data, without what Payload assigns. */
export type Data<T> = Omit<T, "id" | "createdAt" | "updatedAt">;

const valueRows = (list: string[] | undefined) => list?.map((value) => ({ value }));

type BlockDoc = NonNullable<Home["layout"]>[number];

function toBlockDoc(b: HomeBlock): BlockDoc {
  // Field names are the same on both sides; only `anchor` may be absent.
  return { ...b } as BlockDoc;
}

export function toHomeDocs(content: HomeContent): { home: Data<Home>; header: Data<Header>; footer: Data<Footer> } {
  return {
    home: {
      layout: content.blocks.map(toBlockDoc),
      seo: { title: content.seo?.title ?? null, description: content.seo?.description ?? null },
      _status: "published",
    },
    header: {
      nav: content.header.nav.map((l) => ({ ...l })),
      primaryCta: { ...content.header.primaryCta },
      secondaryCta: { ...content.header.secondaryCta },
      menuNote: content.header.menuNote,
    },
    footer: {
      tagline: content.footer.tagline,
      columns: content.footer.columns.map((c) => ({ heading: c.heading, links: c.links.map((l) => ({ ...l })) })),
      company: content.footer.company,
    },
  };
}

/**
 * DEV-02 (plan 63 §4): code media → the `media` group, every image as a `staticSrc` row (no upload). Undefined
 * when the project has no media, so the group stays empty.
 */
export function toMediaDoc(media: ProjectMedia | undefined): Data<DevProject>["media"] {
  if (!media?.images.length) return undefined;
  return {
    kind: media.kind,
    images: media.images.map((img) => ({
      staticSrc: img.src,
      alt: img.alt,
      caption: img.caption,
      width: img.width,
      height: img.height,
      kind: img.kind,
      caseOnly: img.caseOnly ?? false,
    })),
  };
}

export function toDeveloperDocs({ content, layout }: DeveloperSource): {
  profile: Data<ProfileDoc>;
  projects: Data<DevProject>[];
  experiences: Data<DevExperience>[];
} {
  const { profile } = content;
  return {
    profile: {
      name: profile.name,
      handle: profile.handle,
      role: profile.role,
      headline: profile.headline,
      summary: profile.summary,
      summaryShort: profile.summaryShort,
      location: profile.location,
      locationShort: profile.locationShort,
      timezone: profile.timezone,
      availability: { ...profile.availability },
      workingSince: profile.workingSince,
      email: profile.email,
      socials: profile.socials.map((s) => ({ ...s })),
      resume: profile.resume ? { url: profile.resume.url } : undefined,
      // `photo` is an upload: none exists yet.
      skills: content.skills.map((s) => ({ ...s })),
      education: content.education.map((e) => ({ ...e })),
      learning: content.learning.map((l) => ({ ...l })),
      layout: layout.map((t) => ({
        kind: t.kind,
        group: t.kind === "stack" ? t.group : undefined,
        slug: t.kind === "project" ? t.slug : undefined,
        ...t.layout,
      })),
    },
    projects: content.projects.map((p) => ({
      slug: p.slug,
      title: p.title,
      fileName: p.fileName,
      featured: p.featured,
      order: p.order,
      context: p.context,
      role: p.role,
      label: p.label,
      labelShort: p.labelShort,
      summary: p.summary,
      summaryShort: p.summaryShort,
      caseLabel: p.caseLabel,
      lede: p.lede,
      facts: valueRows(p.facts),
      frontmatter: p.frontmatter?.map((f) => ({ ...f })),
      media: toMediaDoc(p.media),
      tags: p.tags.map((t) => ({ ...t })),
      links: p.links ? { ...p.links } : undefined,
      roles: p.roles?.map((r) => ({ ...r })),
      built: p.built?.map((b) => ({ ...b })),
      highlights: p.highlights?.map((h) => ({ ...h })),
      stack: p.stack?.map((g) => ({ group: g.group, items: valueRows(g.items)!, note: g.note, owner: g.owner })),
      team: p.team ? { ...p.team } : undefined,
      nextTime: valueRows(p.nextTime),
      _status: p.status === "published" ? "published" : "draft",
    })),
    experiences: content.experiences.map((e) => ({
      key: e.id,
      title: e.title,
      company: e.company,
      type: e.type,
      location: e.location,
      start: e.start,
      end: e.end,
      highlights: valueRows(e.highlights)!,
      stack: valueRows(e.stack),
      order: e.order,
    })),
  };
}
