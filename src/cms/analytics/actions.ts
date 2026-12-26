"use server";

import config from "@payload-config";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getPayload } from "payload";
import { isCmsAdmin } from "@/cms/roles";
import { markFeedbackRead } from "@/lib/analytics/server";

/**
 * ANL-01: "Mark read" in the Feedback inbox. A server action, so it checks Payload's own session itself: the
 * caller must be a signed-in CMS admin (markFeedbackRead checks the role), whatever the page showed.
 */
export async function markReadAction(formData: FormData): Promise<void> {
  const id = formData.get("id");
  if (typeof id !== "string") return;
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: await headers() });
  if (!isCmsAdmin(user)) return;
  const r = await markFeedbackRead(user, id);
  if (!r.ok) console.error("[analytics] mark read failed", r.ref);
  revalidatePath("/admin/analytics/feedback");
}
