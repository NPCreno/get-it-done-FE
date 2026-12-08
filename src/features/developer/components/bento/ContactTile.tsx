import { bentoCopy } from "../../content/copy";
import type { DeveloperProfile, TileLayout } from "../../types";
import { Tile } from "./BentoGrid";
import { CopyEmailButton } from "./CopyEmailButton";

/** Navy: heading, "Email me" (mailto), the address with a copy button (hidden under 760px), GitHub, LinkedIn. */
export function ContactTile({ profile, layout, index }: { profile: DeveloperProfile; layout: TileLayout; index: number }) {
  const github = profile.socials.find((s) => s.kind === "github")?.url;
  const linkedin = profile.socials.find((s) => s.kind === "linkedin")?.url;
  return (
    <Tile id="contact" data-spy="contact" span={layout} rows={layout.rows} tone={layout.tone} index={index} className="b-contact">
      <p className="b-contact-heading">{bentoCopy.contact.heading}</p>
      <div className="b-contact-actions">
        <a href={`mailto:${profile.email}`} className="b-btn b-btn--white">
          {bentoCopy.contact.emailMe}
        </a>
        <div className="b-contact-address b-wide-only">
          <span>{profile.email}</span>
          <CopyEmailButton email={profile.email} label={bentoCopy.contact.copy} copiedText={bentoCopy.contact.copied} />
        </div>
        <div className="b-contact-links">
          {github && <a href={github}>{bentoCopy.hero.github}</a>}
          {linkedin && <a href={linkedin}>{bentoCopy.hero.linkedin}</a>}
        </div>
      </div>
    </Tile>
  );
}
