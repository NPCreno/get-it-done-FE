import Image from "next/image";
import { bentoCopy } from "../../content/copy";
import { initials } from "../../getDeveloperData";
import type { DeveloperProfile, TileLayout } from "../../types";
import { Short, Tile } from "./BentoGrid";

const socialUrl = (p: DeveloperProfile, kind: "github" | "linkedin") => p.socials.find((s) => s.kind === kind)?.url;

/**
 * Monogram (decorative; the name beside it is real text), name, location and timezone, the h1, the summary and
 * the buttons. Under 760px only GitHub shows (plan 60 review decision 2); the nav's Contact button is the mailto.
 */
export function HeroTile({ profile, layout, index }: { profile: DeveloperProfile; layout: TileLayout; index: number }) {
  const github = socialUrl(profile, "github");
  const linkedin = socialUrl(profile, "linkedin");
  return (
    <Tile id="profile" data-spy="profile" span={layout} rows={layout.rows} tone={layout.tone} index={index} className="b-hero">
      <div className="b-hero-id">
        {profile.photo ? (
          <Image src={profile.photo.src} alt={profile.photo.alt} width={72} height={72} className="b-monogram" />
        ) : (
          <div aria-hidden="true" className="b-monogram">
            {initials(profile.name)}
          </div>
        )}
        <div className="b-hero-who">
          <span className="b-hero-name">{profile.name}</span>
          <span className="b-hero-where">
            <Short long={`${profile.location} · ${profile.timezone}`} short={profile.locationShort && `${profile.locationShort} · ${profile.timezone}`} />
          </span>
        </div>
      </div>
      <div className="b-hero-copy">
        <h1 className="b-h1">{profile.headline}</h1>
        <p className="b-hero-summary">
          <Short long={profile.summary} short={profile.summaryShort} />
        </p>
      </div>
      <div className="b-hero-actions">
        <a href={`mailto:${profile.email}`} className="b-btn b-btn--ink b-wide-only">
          {bentoCopy.hero.getInTouch}
        </a>
        {github && (
          <a href={github} className="b-btn b-btn--outline b-btn--grow">
            {bentoCopy.hero.github}
          </a>
        )}
        {linkedin && (
          <a href={linkedin} className="b-btn b-btn--outline b-wide-only">
            {bentoCopy.hero.linkedin}
          </a>
        )}
        {profile.resume && (
          <a href={profile.resume.url} className="b-btn b-btn--outline b-wide-only">
            {bentoCopy.hero.resume}
          </a>
        )}
      </div>
    </Tile>
  );
}
