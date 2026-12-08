import type { FooterContent, HeaderContent, HomeBlock } from "../app/(frontend)/(marketing)/home.content";
import type { DeveloperContent, LaidOutTile } from "../features/developer/types";

export type { FooterContent, HeaderContent };

/** What the marketing pages read (CMS-01): the blocks, the two globals and the page's SEO text. */
export type HomeContent = {
  blocks: HomeBlock[];
  header: HeaderContent;
  footer: FooterContent;
  /** Absent = the code's title and description. */
  seo?: { title?: string; description?: string };
};

/** What the `/developer` pages read (CMS-01): the content (drafts included until `getDeveloperData`) and the Bento layout. */
export type DeveloperSource = {
  content: DeveloperContent;
  layout: LaidOutTile[];
};
