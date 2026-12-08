import { blobEnabled, cmsEnabled } from "@/cms/enabled";
import { serveLocalMedia } from "@/cms/localMedia";

/** CMS-01: local uploads only (see `serveLocalMedia`). With Vercel Blob the images use their Blob URLs instead. */
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return serveLocalMedia(file, { enabled: cmsEnabled() && !blobEnabled() });
}
