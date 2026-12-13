import { NextRequest } from "next/server";
import { passwordResetConfirmPath } from "@/app/api/paths";
import { buildResetConfirmPayload } from "../payload";
import { forwardReset } from "../forward";

/** UX-03: the backend may take up to a minute to wake; let the function run that long. */
export const maxDuration = 60;

/** FEAT-02: `/reset-password`'s "Save password". Forwards only `token` and `newPassword`. */
export async function POST(req: NextRequest) {
  return forwardReset(req, {
    path: passwordResetConfirmPath(),
    build: buildResetConfirmPayload,
    withData: true,
    unavailable: "Couldn't save your password. Try again in a minute.",
  });
}
