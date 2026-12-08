import type { Metadata } from "next";
import { RenderBlocks } from "./blocks/RenderBlocks";
import { MarketingHeader } from "./globals/MarketingHeader";
import { homeBlocks } from "./home.content";
import { OG_IMAGE } from "./seo";

const TITLE = "Get It Done: finish the day feeling good about it";
const DESCRIPTION =
  "A free task tracker that gives you credit for what you finish: a daily wrap-up, quiet streaks and a monthly recap. Try the demo, no account needed.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", siteName: "Get It Done", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE.url] },
};

/** RD-6: board 21's homepage. A signed-in visitor never sees it: the middleware sends them to /dashboard. */
export default function HomePage() {
  return (
    <>
      <MarketingHeader current="/" />
      <main>
        <RenderBlocks blocks={homeBlocks} />
      </main>
    </>
  );
}
