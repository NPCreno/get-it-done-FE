import type { HomeContent } from "@/cms/types";
import { RenderBlocks } from "./blocks/RenderBlocks";
import { MarketingHeader } from "./globals/MarketingHeader";

/** RD-6: board 21's homepage, from the CMS content (CMS-01) or the code content. */
export function HomeView({ content }: { content: HomeContent }) {
  return (
    <>
      <MarketingHeader current="/" header={content.header} />
      <main>
        <RenderBlocks blocks={content.blocks} />
      </main>
    </>
  );
}
