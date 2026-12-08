/* CMS-01 (plan 62 §1): Payload's REST API at /cms-api (never /api, which is the BFF's). No GraphQL routes. */
import config from "@payload-config";
import { REST_DELETE, REST_GET, REST_OPTIONS, REST_PATCH, REST_POST, REST_PUT } from "@payloadcms/next/routes";
import { cmsEnabled } from "@/cms/enabled";
import { payloadReady } from "@/cms/payloadReady";
import { CMS_UNAVAILABLE } from "@/cms/unavailable";

type Handler = (request: Request, args: { params: Promise<{ slug: string[] }> }) => Promise<Response>;

/**
 * CMS off: 404 without touching Payload (the proxy already answers 404; this covers a direct hit). CMS down (Payload
 * can't start): 503 and one log line without connection details.
 */
const guard =
  (handler: Handler): Handler =>
  async (request, args) => {
    if (!cmsEnabled()) return new Response("Not found", { status: 404 });
    if (!(await payloadReady("api"))) return Response.json({ errors: [{ message: CMS_UNAVAILABLE }] }, { status: 503 });
    return handler(request, args);
  };

export const GET = guard(REST_GET(config));
export const POST = guard(REST_POST(config));
export const DELETE = guard(REST_DELETE(config));
export const PATCH = guard(REST_PATCH(config));
export const PUT = guard(REST_PUT(config));
export const OPTIONS = guard(REST_OPTIONS(config));
