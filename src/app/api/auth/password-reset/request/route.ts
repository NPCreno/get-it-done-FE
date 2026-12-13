import { NextRequest } from "next/server";
import { passwordResetRequestPath } from "@/app/api/paths";
import { buildResetRequestPayload } from "../payload";
import { forwardReset } from "../forward";

/** UX-03: the backend may take up to a minute to wake; let the function run that long. */
export const maxDuration = 60;

/** FEAT-02: "Email me a link". Forwards only `email`; the BE answers 202 for any address. */
export async function POST(req: NextRequest) {
  return forwardReset(req, {
    path: passwordResetRequestPath(),
    build: buildResetRequestPayload,
    withData: false,
    unavailable: "Couldn't send the link. Try again in a minute.",
  });
}
