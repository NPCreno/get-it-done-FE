import config from "@payload-config";
import { getPayload } from "payload";
import { cache } from "react";
import { logCmsFailure } from "./unavailable";

/**
 * CMS-01: whether Payload can start (its database answers). `/admin` and `/cms-api` ask first, so a CMS that is down
 * gives the "unavailable" answer and one log line without connection details, instead of Payload's own error
 * output (which names the host). Payload keeps a started instance, so this costs nothing once it is up; while the
 * database is down, every request tries again. `cache`: the admin layout and page share one answer per request.
 */
export const payloadReady = cache(async (label: string): Promise<boolean> => {
  try {
    await getPayload({ config });
    return true;
  } catch (err) {
    logCmsFailure(label, err);
    return false;
  }
});
