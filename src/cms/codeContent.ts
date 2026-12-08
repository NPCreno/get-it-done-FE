import { footer, header, homeBlocks, homeSeo } from "../app/(frontend)/(marketing)/home.content";
import { profileLayout } from "../features/developer/content/layout";
import { developerContent } from "../features/developer/getDeveloperData";
import type { DeveloperSource, HomeContent } from "./types";

/**
 * CMS-01 (plan 62 principle 2): today's code content, kept as the fallback (CMS off, down or slow) and as the seed
 * of a fresh CMS database. The pages read exactly this when the CMS is off.
 */
export const CODE_HOME: HomeContent = { blocks: homeBlocks, header, footer, seo: homeSeo };

export const CODE_DEVELOPER: DeveloperSource = { content: developerContent, layout: profileLayout };
