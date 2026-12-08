import Link from "next/link";
import { BentoGrid, Tile } from "@/features/developer/components/bento/BentoGrid";
import { CaseTopBar } from "@/features/developer/components/bento/CaseStudy";
import { bentoCopy } from "@/features/developer/content/copy";
import { getDeveloperContent } from "@/cms/load";
import { getDeveloperData } from "@/features/developer/getDeveloperData";

/** HC-Spec §6: an unknown or draft slug, inside the same layout: one white tile and a Back to profile button. */
export default async function DeveloperNotFound() {
  const { profile } = getDeveloperData((await getDeveloperContent()).content);
  return (
    <div className="b-wrap">
      <CaseTopBar name={profile.name} back={false} />
      <main id="main" tabIndex={-1} className="b-main">
        <BentoGrid variant="case">
          <Tile span={{ lg: 12, md: 6 }} index={0} className="b-missing">
            <h1 className="b-missing-title">{bentoCopy.notFound.title}</h1>
            <Link href="/developer" className="b-btn b-btn--ink">
              {bentoCopy.notFound.back}
            </Link>
          </Tile>
        </BentoGrid>
      </main>
    </div>
  );
}
