import { draftMode } from "next/headers";
import { cmsEnabled } from "@/cms/enabled";
import { handlePreviewExit } from "@/cms/preview";

/** CMS-01: leaves draft mode. */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handlePreviewExit(request, { enabled: cmsEnabled(), disableDraftMode: async () => (await draftMode()).disable() });
}
