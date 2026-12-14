"use server";

import { z } from "zod";
import { getUpdatesContent } from "@/cms/load";
import { filterReleases, olderThan, parseTypeParam, VERSION_RE } from "@/features/updates/select";
import type { Release } from "@/features/updates/types";

const Input = z.object({ afterVersion: z.string().regex(VERSION_RE), type: z.string().max(20).optional() });

/**
 * UPD-01 (handover §8): "Show older releases". Reads the same cached, published-only list as the page (never drafts)
 * and returns the next `olderStep` releases after `afterVersion`, filtered by `type` when one is set.
 */
export async function loadOlderReleases(input: { afterVersion: string; type?: string }): Promise<{ releases: Release[]; hasMore: boolean }> {
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { releases: [], hasMore: false };
  const { settings, releases } = await getUpdatesContent(false);
  const filtered = filterReleases(releases, parseTypeParam(parsed.data.type));
  return olderThan(filtered, parsed.data.afterVersion, settings.olderStep);
}
