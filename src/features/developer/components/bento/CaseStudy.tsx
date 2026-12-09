import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { bentoCopy } from "../../content/copy";
import { caseStudyTiles, initials, phoneImages, projectPath, screenImages, siblingOf } from "../../getDeveloperData";
import type { DeveloperData, Project } from "../../types";
import { BentoGrid, cx, Tile } from "./BentoGrid";
import { Chip, ChipList } from "./Chip";
import { PhoneShot, ScreenFigure } from "./PhoneShot";
import { ProjectLinks } from "./ProjectTile";

/** Body text with `backticks` rendered as code (the board's `useToast()`). */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((part, i) => (i % 2 === 1 ? <code key={i}>{part}</code> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}

/** The case-study top bar: Back to profile and the logo. */
export function CaseTopBar({ name, back = true }: { name: string; back?: boolean }) {
  return (
    <header className="b-top">
      {back && (
        <Link href="/developer" className="b-back">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          {bentoCopy.caseStudy.backToProfile}
        </Link>
      )}
      <span className="b-logo">{initials(name)}</span>
    </header>
  );
}

/**
 * `/developer/projects/[slug]`: board "Bento · project case study". Every tile is optional; absent tiles are
 * dropped and the rest of their row widens (`caseStudyTiles`), so the grid has no holes.
 */
export function CaseStudy({ project: p, data }: { project: Project; data: DeveloperData }) {
  const tiles = caseStudyTiles(p, data);
  const sibling = siblingOf(data, p.slug);
  const screens = screenImages(p);
  const phones = phoneImages(p);
  const c = bentoCopy.caseStudy;

  const render = (kind: (typeof tiles)[number]["kind"], span: { lg: number; md: number }, index: number): ReactNode => {
    const common = { span, index };
    switch (kind) {
      case "header":
        return (
          <Tile as="header" {...common} className="b-case-head">
            <span className="b-label">{p.caseLabel ?? p.label}</span>
            <h1 className="b-case-h1">{p.title}</h1>
            <p className="b-case-lede">{p.lede ?? p.summary}</p>
            {p.facts && p.facts.length > 0 && (
              <ChipList>
                {p.facts.map((f) => (
                  <Chip key={f} tone="fact">
                    {f}
                  </Chip>
                ))}
              </ChipList>
            )}
            <ProjectLinks project={p} />
          </Tile>
        );
      case "role":
        return (
          <Tile {...common} tone="navy" className="b-case-role">
            <span className="b-label b-label--navy">{c.myRole}</span>
            <p className="b-case-role-title">{p.role}</p>
            <dl className="b-case-roles">
              {p.roles!.map((r) => (
                <div key={r.who}>
                  <dt>{r.who}</dt>
                  <dd>{r.did}</dd>
                </div>
              ))}
            </dl>
          </Tile>
        );
      case "screens":
        // DEV-02: a `screen` project shows its 16:10 screens in a gallery, then its phone shots; a `phones`
        // project (Stash It) shows its phones in a row, as before.
        return (
          <Tile {...common} tone="peach" aria-label={c.screens} className={cx("b-case-screens", screens.length > 0 && "b-case-screens--gallery")}>
            {screens.map((img) => (
              <ScreenFigure key={img.src} image={img} />
            ))}
            {screens.length > 0 && phones.length > 0 ? (
              <div className="b-case-gallery-phones">
                {phones.map((img) => (
                  <PhoneShot key={img.src} image={img} size="case" />
                ))}
              </div>
            ) : (
              phones.map((img) => <PhoneShot key={img.src} image={img} size="case" />)
            )}
          </Tile>
        );
      case "built":
        return (
          <Tile {...common} className="b-case-built">
            <h2 className="b-case-h2">{c.built}</h2>
            <ul className="b-built">
              {p.built!.map((b) => (
                <li key={b.title}>
                  <b>{b.title}</b> <RichText text={b.body} />
                </li>
              ))}
            </ul>
          </Tile>
        );
      case "highlights":
        return (
          <Tile {...common} className="b-case-high">
            <h2 className="b-case-h2">{c.highlights}</h2>
            <dl className="b-high">
              {p.highlights!.map((h) => (
                <div key={h.title}>
                  <dt>{h.title}</dt>
                  <dd>
                    <RichText text={h.body} />
                  </dd>
                </div>
              ))}
            </dl>
          </Tile>
        );
      case "stack":
        return (
          <Tile {...common} className="b-case-stack">
            <h2 className="b-case-h3">{c.stack}</h2>
            {p.stack!.filter((g) => g.items.length > 0).map((g) => (
              <Fragment key={g.group}>
                <span className="b-label b-label--small">{g.group}</span>
                <ChipList className="b-chips--small">
                  {g.items.map((item) => (
                    <Chip key={item} tone={g.owner === "teammate" ? "outline" : "peach"}>
                      {item}
                    </Chip>
                  ))}
                </ChipList>
                {g.note && <p className="b-foot">{g.note}</p>}
              </Fragment>
            ))}
          </Tile>
        );
      case "team":
        return (
          <Tile {...common} tone="mint" className="b-case-team">
            <h2 className="b-case-h3">{c.team}</h2>
            <p className="b-case-team-body">{p.team!.body}</p>
            {p.team!.evidence && <p className="b-case-team-evidence">{p.team!.evidence}</p>}
          </Tile>
        );
      case "nextTime":
        return (
          <Tile {...common} tone="dashed" className="b-case-next">
            <h2 className="b-case-h3">{c.nextTime}</h2>
            <ul className="b-bullets">
              {p.nextTime!.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </Tile>
        );
      case "sibling":
        return (
          <Tile as="a" href={projectPath(sibling!.project.slug)} {...common} className="b-case-link">
            <span className="b-case-link-small">{sibling!.direction === "previous" ? c.previous : c.next}</span>
            <span className="b-case-link-big">{sibling!.direction === "previous" ? `← ${sibling!.project.title}` : `${sibling!.project.title} →`}</span>
          </Tile>
        );
      case "contact":
        return (
          <Tile as="a" href={`mailto:${data.profile.email}`} {...common} tone="navy" className="b-case-link b-case-link--end">
            <span className="b-case-link-small b-case-link-small--navy">{c.likeWhatYouSee}</span>
            <span className="b-case-link-big">{c.getInTouch}</span>
          </Tile>
        );
    }
  };

  return (
    <div className="b-wrap">
      <CaseTopBar name={data.profile.name} />
      <main id="main" tabIndex={-1} className="b-main">
        <BentoGrid variant="case">{tiles.map((t, i) => (
            <Fragment key={t.kind}>{render(t.kind, { lg: t.lg, md: t.md }, i)}</Fragment>
          ))}</BentoGrid>
      </main>
    </div>
  );
}
