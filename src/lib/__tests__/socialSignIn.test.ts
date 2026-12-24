import { describe, expect, it } from "vitest";
import contract from "@/app/contracts/api-contract.json";
import {
  isProviderUrl,
  parseStateCookie,
  readCallbackParams,
  SOCIAL,
  socialDoneHref,
  socialErrorText,
  stateCookieValue,
} from "../socialSignIn";

describe("FEAT-04b socialSignIn", () => {
  it("copies the BE contract exactly", () => {
    const c = contract.social;
    expect(SOCIAL.callbackPath).toBe(c.callbackPath);
    expect(SOCIAL.stateMinutes).toBe(c.stateMinutes);
    expect(SOCIAL.labels).toEqual(c.labels);
    expect(SOCIAL.messages).toEqual(c.messages);
    expect(c.providers).toEqual(["google", "discord", "facebook"]);
  });

  it("the state cookie round-trips and rejects anything else", () => {
    expect(parseStateCookie(stateCookieValue("delete", "google", "abc"))).toEqual({ mode: "delete", provider: "google", state: "abc" });
    const v = stateCookieValue("link", "discord", "abc_DEF-123");
    expect(parseStateCookie(v)).toEqual({ mode: "link", provider: "discord", state: "abc_DEF-123" });
    for (const bad of [undefined, "", "login.google", "x.google.abc", "login.github.abc", "login.google.a.b", "login.google.a b"])
      expect(parseStateCookie(bad)).toBeNull();
  });

  it("only the provider's own origin is a consent URL", () => {
    expect(isProviderUrl("google", "https://accounts.google.com/o/oauth2/v2/auth?a=1")).toBe(true);
    expect(isProviderUrl("google", "https://accounts.google.com.evil.example/")).toBe(false);
    expect(isProviderUrl("discord", "https://discord.com/oauth2/authorize")).toBe(true);
    expect(isProviderUrl("discord", "http://discord.com/oauth2/authorize")).toBe(false);
    expect(isProviderUrl("discord", "javascript:alert(1)")).toBe(false);
    expect(isProviderUrl("facebook", "https://www.facebook.com/v27.0/dialog/oauth?client_id=x")).toBe(true);
    expect(isProviderUrl("facebook", "https://facebook.com.evil.example/dialog/oauth")).toBe(false);
  });

  it("error text: the BE's own sentences, else fixed copy", () => {
    expect(socialErrorText(409, SOCIAL.messages.identityTaken)).toBe(SOCIAL.messages.identityTaken);
    expect(socialErrorText(400, "SQL detail")).toBe(SOCIAL.messages.stateInvalid);
    expect(socialErrorText(502, null)).toBe(SOCIAL.messages.providerFailed);
    expect(socialErrorText(429, null)).toMatch(/Too many tries/);
  });

  it("where to go after a callback", () => {
    expect(socialDoneHref("login", "google")).toBe("/dashboard");
    expect(socialDoneHref("login", "google", "/oauth/authorize?client_id=x")).toBe("/oauth/authorize?client_id=x");
    expect(socialDoneHref("login", "google", "//evil.example")).toBe("/dashboard");
    expect(socialDoneHref("delete", "google")).toBe("/");
    expect(socialDoneHref("link", "google")).toBe("/profileSettings?connected=google#settings-connected");
  });

  it("reads the callback query once and removes it from the address bar", () => {
    const calls: unknown[][] = [];
    const w = (search: string) => ({
      location: { search, pathname: "/auth/callback/google" } as Location,
      history: { replaceState: (...a: unknown[]) => calls.push(a) } as unknown as History,
    });
    expect(readCallbackParams(w("?code=4%2Fabc&state=xyz"))).toEqual({ kind: "ok", code: "4/abc", state: "xyz" });
    expect(calls[0]).toEqual([null, "", "/auth/callback/google"]);
    expect(readCallbackParams(w("?error=access_denied&state=xyz"))).toEqual({ kind: "cancelled" });
    expect(readCallbackParams(w("?state=xyz"))).toEqual({ kind: "incomplete" });
    expect(readCallbackParams(w(""))).toEqual({ kind: "incomplete" });
  });
});
