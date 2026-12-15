"use server";

import { z } from "zod";
import { getUpdatesContent } from "@/cms/load";
import { DAY_RE, filterReleases, olderThan, parseTypeParam, VERSION_RE } from "@/features/updates/select";
import type { Release } from "@/features/updates/types";

const Input = z.object({ afterVersion: z.string().regex(VERSION_RE), afterDate: z.string().regex(DAY_RE), type: z.string().max(20).optional() });

/**
 * UPD-01 (handover §8): "Show older releases". Reads the same cached, published-only list as the page (never drafts)
 * and returns the next `olderStep` releases that sort after the last one shown (its date and version), filtered by
 * `type` when one is set. A position, not a lookup: paging goes on if that release was unpublished meanwhile.
 */
export async function loadOlderReleases(input: { afterVersion: string; afterDate: string; type?: string }): Promise<{ releases: Release[]; hasMore: boolean }> {
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { releases: [], hasMore: false };
  const { settings, releases } = await getUpdatesContent(false);
  const filtered = filterReleases(releases, parseTypeParam(parsed.data.type));
  return olderThan(filtered, { version: parsed.data.afterVersion, releaseDate: parsed.data.afterDate }, settings.olderStep);
}
