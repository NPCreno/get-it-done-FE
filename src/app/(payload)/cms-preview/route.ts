import { draftMode } from "next/headers";
import { cmsEnabled } from "@/cms/enabled";
import { handlePreview } from "@/cms/preview";

/** CMS-01: live preview entry. 401 without an editor session; draft mode on and a same-site redirect with one. */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handlePreview(request, {
    enabled: cmsEnabled(),
    authenticate: async (headers) => {
      const [{ getPayload }, { default: config }] = await Promise.all([import("payload"), import("@payload-config")]);
      const payload = await getPayload({ config });
      const { user } = await payload.auth({ headers });
      return Boolean(user && user.collection === "cms-users");
    },
    enableDraftMode: async () => (await draftMode()).enable(),
  });
}
