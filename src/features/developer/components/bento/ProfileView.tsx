import { bentoCopy } from "../../content/copy";
import { profileLayout } from "../../content/layout";
import { findProject, initials, resolveProfileTiles, skillsIn } from "../../getDeveloperData";
import type { DeveloperData, LaidOutTile } from "../../types";
import { BentoGrid } from "./BentoGrid";
import { ContactTile } from "./ContactTile";
import { EducationTile } from "./EducationTile";
import { ExperienceTile } from "./ExperienceTile";
import { HeroTile } from "./HeroTile";
import { LearningTile } from "./LearningTile";
import { PillNav, type PillNavItem } from "./PillNav";
import { ProjectTile } from "./ProjectTile";
import { StackTile } from "./StackTile";
import { StatusTile } from "./StatusTile";
import { ToolboxTile } from "./ToolboxTile";

/** The pill nav's sections, only for tiles that render (review decision 3: Profile → #profile). */
export function navItems(tiles: LaidOutTile[]): PillNavItem[] {
  const has = (kind: LaidOutTile["kind"]) => tiles.some((t) => t.kind === kind);
  const items: PillNavItem[] = [];
  if (has("hero")) items.push({ id: "profile", label: bentoCopy.nav.profile });
  if (has("project")) items.push({ id: "work", label: bentoCopy.nav.work });
  if (has("experience")) items.push({ id: "exp", label: bentoCopy.nav.experience });
  if (has("contact")) items.push({ id: "contact", label: bentoCopy.nav.contact });
  return items;
}

/** `/developer`: board "Bento · profile". Tiles render in `profileLayout` order at every width (review decision 1). */
export function ProfileView({ data, layout = profileLayout }: { data: DeveloperData; layout?: LaidOutTile[] }) {
  const tiles = resolveProfileTiles(layout, data);
  const firstProject = tiles.findIndex((t) => t.kind === "project");
  const { profile } = data;
  const linkedin = profile.socials.find((s) => s.kind === "linkedin")?.url;

  return (
    <div className="b-wrap">
      <header className="b-top">
        <span className="b-logo">{initials(profile.name)}</span>
        <PillNav items={navItems(tiles)} label={bentoCopy.nav.label} />
        <a href={`mailto:${profile.email}`} className="b-btn b-btn--ink b-btn--nav b-narrow-only">
          {bentoCopy.nav.contact}
        </a>
      </header>
      <main id="main" tabIndex={-1} className="b-main">
        <BentoGrid>
          {tiles.map((tile, i) => {
            const key = tile.kind === "project" ? `project-${tile.slug}` : tile.kind;
            const common = { layout: tile.layout, index: i };
            switch (tile.kind) {
              case "hero":
                return <HeroTile key={key} profile={profile} {...common} />;
              case "status":
                return <StatusTile key={key} profile={profile} {...common} />;
              case "stack":
                return <StackTile key={key} skills={skillsIn(data, tile.group)} {...common} />;
              case "project":
                return <ProjectTile key={key} project={findProject(data, tile.slug)!} spyId={i === firstProject ? "work" : undefined} {...common} />;
              case "experience":
                return <ExperienceTile key={key} experiences={data.experiences} linkedin={linkedin} {...common} />;
              case "toolbox":
                return <ToolboxTile key={key} skills={data.skills} {...common} />;
              case "education":
                return <EducationTile key={key} education={data.education[0]} {...common} />;
              case "learning":
                return <LearningTile key={key} learning={data.learning} alsoWorkedWith={skillsIn(data, "alsoWorkedWith")} {...common} />;
              case "contact":
                return <ContactTile key={key} profile={profile} {...common} />;
            }
          })}
        </BentoGrid>
      </main>
    </div>
  );
}
