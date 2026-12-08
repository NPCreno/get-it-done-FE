import Link from "next/link";
import { bentoCopy } from "../../content/copy";
import { hasCaseStudyBody, projectPath } from "../../getDeveloperData";
import type { Project, TileLayout } from "../../types";
import { cx, Short, Tile } from "./BentoGrid";
import { PhoneShot, ScreenShot } from "./PhoneShot";

const LINK_ORDER = ["live", "repoFrontend", "repoBackend"] as const;

/** The project's public links in board order. A missing link renders nothing; no links = no link row. */
export function ProjectLinks({ project, className = "" }: { project: Project; className?: string }) {
  const links = LINK_ORDER.flatMap((key) => {
    const href = project.links?.[key];
    if (!href) return [];
    const label: { long: string; short?: string } = bentoCopy.project.links[key];
    return [{ key, href, label }];
  });
  if (links.length === 0) return null;
  return (
    <div className={cx("b-links", className)}>
      {links.map((l) => (
        <a key={l.key} href={l.href} className="b-link">
          <Short long={l.label.long} short={l.label.short} />
        </a>
      ))}
    </div>
  );
}

/**
 * HC-Spec §4: `media: 'screen'` (16:10, left) or `'phones'` (up to 3 on peach, right; above the text on mobile,
 * a visual swap of non-focusable images only). Without media the tile is text only, same columns, no grey box.
 */
export function ProjectTile({ project, layout, index, spyId }: { project: Project; layout: TileLayout; index: number; spyId?: string }) {
  const media = project.media?.images.length ? project.media : undefined;
  const phones = media?.kind === "phones" ? media.images.slice(0, 3) : [];
  const screen = media?.kind === "screen" ? media.images[0] : undefined;
  const hasMedia = phones.length > 0 || Boolean(screen);
  const featured = project.featured;
  return (
    <Tile
      id={spyId}
      data-spy="work"
      span={layout}
      rows={layout.rows}
      tone={layout.tone}
      index={index}
      className={cx("b-project", hasMedia && "b-project--media", phones.length > 0 && "b-project--phones")}
    >
      {screen && (
        <div className="b-project-screen">
          <ScreenShot image={screen} priority={featured} />
        </div>
      )}
      <div className="b-project-text">
        <span className="b-label">
          <Short long={project.label} short={project.labelShort} />
        </span>
        <h2 className={cx("b-project-title", featured && "b-project-title--featured")}>{project.title}</h2>
        <p className="b-project-summary">
          <Short long={project.summary} short={project.summaryShort} />
        </p>
        {project.tags.length > 0 && <span className="b-project-tags b-wide-only">{project.tags.map((t) => t.label).join(" · ")}</span>}
        <div className="b-project-foot">
          <ProjectLinks project={project} />
          {hasCaseStudyBody(project) && (
            <Link href={projectPath(project.slug)} className="b-link">
              {bentoCopy.project.readCaseStudy}
            </Link>
          )}
        </div>
      </div>
      {phones.length > 0 && (
        <div className="b-project-phones">
          {phones.map((img) => (
            <PhoneShot key={img.src} image={img} size="tile" showCaption={false} />
          ))}
        </div>
      )}
    </Tile>
  );
}
