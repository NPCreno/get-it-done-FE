import { getAccessToken, parseJwt } from "@/app/utils/utils";

/** The user id in the current access token (undefined: no token, or not in a browser). */
export function signedInUserId(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const token = getAccessToken();
  return token ? tokenUserId(token) : undefined;
}

/** The user id a token carries. */
export function tokenUserId(token: string): string | undefined {
  const id = parseJwt(token)?.user?.user_id;
  return typeof id === "string" ? id : undefined;
}
