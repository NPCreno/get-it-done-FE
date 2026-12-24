import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LEGAL_LINKS, PASSWORD_RESET_ENABLED } from "@/lib/passwordReset";
import { signUpSchema } from "@/app/schemas/signUpSchema";
import LoginForm from "../LoginForm";
import SignupForm from "../SignupForm";
import ForgotPasswordView from "../ForgotPasswordView";
import {
  EMAIL_HINT,
  FORGOT_COPY,
  LOGIN_COPY,
  SIDE_PANEL,
  SIGNUP_COPY,
  SIGNUP_FIELDS,
  TOO_MANY_REQUESTS,
  forgotSentMessage,
  loginAlertFor,
  loginRequestBody,
  passwordHint,
  showTermsLine,
  wrongCredentialsParts,
} from "../authCopy";

/** R2 (plan 55-R2 §4): board 06's copy per state, the hidden reset links, the password hint, the username kept. */

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

describe("board 06 copy, word for word", () => {
  it("log in", () => {
    expect(LOGIN_COPY).toMatchObject({
      title: "Welcome back",
      subtitle: "Log in to pick up today's list.",
      email: "Email",
      password: "Password",
      forgot: "Forgot password?",
      submit: "Log in",
      altLead: "New here?",
      altLink: "Create an account",
    });
  });

  it("sign up", () => {
    expect(SIGNUP_COPY).toMatchObject({
      title: "Create your account",
      subtitle: "It takes a minute. Then you can write down your first task.",
      name: "Your name",
      email: "Email",
      password: "Password",
      submit: "Create account",
      altLead: "Have an account?",
      altLink: "Log in",
    });
    expect(SIGNUP_COPY.terms.join("")).toBe("By creating an account you agree to the Terms and Privacy policy.");
    expect(EMAIL_HINT).toBe("Add the full address, like name@example.com.");
  });

  it("forgot password", () => {
    expect(FORGOT_COPY.title).toBe("Reset your password");
    expect(FORGOT_COPY.subtitle).toBe("Enter the email you signed up with and we'll send you a link to set a new password.");
    expect(FORGOT_COPY.sendAgain).toBe("Send the link again");
    expect(FORGOT_COPY.back).toBe("Back to log in");
    expect(forgotSentMessage("rence@gmail.com")).toBe(
      "If an account uses rence@gmail.com, we've sent a reset link there. Nothing after a few minutes? Check spam, then try again."
    );
  });

  it("the side panel's static example", () => {
    expect(SIDE_PANEL).toEqual({
      label: "Example daily summary",
      date: "Saturday 7 November",
      headline: "All 3 done",
      rows: ["Renew passport photos", "Spanish lesson 14", "Clear the garage shelf"],
      focus: "1 h 40 min focused over 4 sessions.",
    });
  });
});

describe("the login alert", () => {
  it("401 is the wrong-credentials sentence; it ends after 'typo.' while reset is off", () => {
    expect(loginAlertFor(401, "Invalid credentials")).toEqual({ kind: "credentials" });
    const off = wrongCredentialsParts(false);
    expect(`${off.before}${off.link ?? ""}${off.after}`).toBe("That email and password don't match. Check for a typo.");
    expect(off.link).toBeNull();
    const on = wrongCredentialsParts(true);
    expect(`${on.before}${on.link}${on.after}`).toBe("That email and password don't match. Check for a typo, or reset your password.");
  });

  it("BUG-08's lockout keeps the BE sentence; another 429 gets fixed copy", () => {
    const lock = "Too many failed attempts for this account. Try again in 15 minutes.";
    expect(loginAlertFor(429, lock)).toEqual({ kind: "text", text: lock });
    expect(loginAlertFor(429, "ThrottlerException: Too Many Requests")).toEqual({ kind: "text", text: TOO_MANY_REQUESTS });
    expect(loginAlertFor(429, undefined)).toEqual({ kind: "text", text: TOO_MANY_REQUESTS });
  });

  it("UX-01: a 429 with Retry-After names the wait", () => {
    expect(loginAlertFor(429, "ThrottlerException: Too Many Requests", 40)).toEqual({
      kind: "text",
      text: "Too many attempts. Try again in 40 seconds.",
    });
    const lock = "Too many failed attempts for this account. Try again in 15 minutes.";
    expect(loginAlertFor(429, lock, 600)).toEqual({
      kind: "text",
      text: "Too many failed attempts for this account. Try again in 10 minutes.",
    });
    expect(loginAlertFor(429, lock, null)).toEqual({ kind: "text", text: lock });
    expect(loginAlertFor(401, "x", 30)).toEqual({ kind: "credentials" });
  });

  it("anything else keeps today's text", () => {
    expect(loginAlertFor(502, "Login failed")).toEqual({ kind: "text", text: "Login failed" });
    expect(loginAlertFor(0, null)).toEqual({ kind: "text", text: "Login failed" });
    expect(loginAlertFor(400, ["array"])).toEqual({ kind: "text", text: "Login failed" });
  });
});

describe("hidden until real pages exist (legal links on since LEGAL-01)", () => {
  it("password reset is on since FEAT-12 (recovery codes); the legal links are on since LEGAL-01", () => {
    expect(PASSWORD_RESET_ENABLED).toBe(true);
    expect(LEGAL_LINKS).toEqual({ terms: "/terms", privacy: "/privacy" });
    expect(showTermsLine(LEGAL_LINKS)).toBe(true);
    expect(showTermsLine(null)).toBe(false);
    expect(showTermsLine({ terms: "/terms", privacy: "/privacy" })).toBe(true);
  });

  it("log in renders no reset link and no 'Forgot password?' with the flag off", () => {
    const html = renderToStaticMarkup(createElement(LoginForm, { resetEnabled: false, preview: { alert: { kind: "credentials" } } }));
    expect(html).not.toContain("Forgot password?");
    expect(html).not.toContain("/forgot-password");
    expect(text(html)).toContain("That email and password don't match. Check for a typo.");
    expect(text(html)).toContain("New here? Create an account");
  });

  it("with the flag on (the default since FEAT-12), both links appear as drawn", () => {
    const html = renderToStaticMarkup(createElement(LoginForm, { preview: { alert: { kind: "credentials" } } }));
    expect(html).toContain("Forgot password?");
    expect(html.match(/href="\/forgot-password"/g)).toHaveLength(2);
  });

  it("LEGAL-01: sign up renders the terms line, linking /terms and /privacy", () => {
    const html = renderToStaticMarkup(createElement(SignupForm, { onSignedUp: () => undefined }));
    expect(text(html)).toMatch(/By creating an account you agree to the  ?Terms  ?and  ?Privacy policy ?\./);
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="/privacy"');
    expect(html).not.toContain("[Terms]");
  });
});

describe("sign up keeps today's username field (deviation)", () => {
  it("fields in order: name, username, email, password", () => {
    expect(SIGNUP_FIELDS).toEqual(["fullname", "username", "email", "password"]);
    const html = renderToStaticMarkup(createElement(SignupForm, { onSignedUp: () => undefined }));
    const names = [...html.matchAll(/<input[^>]*name="(\w+)"/g)].map((m) => m[1]);
    expect(names).toEqual(["fullname", "username", "email", "password"]);
    expect(text(html)).toMatch(/Your name .*Username .*Email .*Password/);
    expect(html).toMatch(/autocomplete="new-password"/i);
    expect(html).toMatch(/autocomplete="username"/i);
  });

  it("no confirm-password field (board 06 has the show-password toggle instead)", () => {
    expect(Object.keys(signUpSchema.fields)).toEqual(["fullname", "username", "email", "password"]);
  });

  it("an address without a full domain gets the board's hint", () => {
    expect(() => signUpSchema.validateSyncAt("email", { email: "rence@gmail" })).toThrow(EMAIL_HINT);
    expect(() => signUpSchema.validateSyncAt("email", { email: "rence" })).toThrow(EMAIL_HINT);
    expect(signUpSchema.validateSyncAt("email", { email: "rence@gmail.com" })).toBe("rence@gmail.com");
  });
});

describe("the live password hint", () => {
  it("valid: 'N characters. Long enough.' in success", () => {
    expect(passwordHint("lemontree42", false)).toEqual({ tone: "success", text: "11 characters. Long enough." });
    expect(passwordHint("abcde1", true)).toEqual({ tone: "success", text: "6 characters. Long enough." });
  });

  it("too short or no number: today's rule text, neutral while typing, an error once shown", () => {
    expect(passwordHint("abc", false)).toEqual({ tone: "neutral", text: "Password must be at least 6 characters long" });
    expect(passwordHint("abc", true)).toEqual({ tone: "error", text: "Password must be at least 6 characters long" });
    expect(passwordHint("abcdefg", false)).toEqual({ tone: "neutral", text: "Password must contain at least one number" });
    expect(passwordHint("a".repeat(20) + "1", false)?.text).toBe("Password must be at most 20 characters long");
  });

  it("empty: nothing until the field was left or the form submitted", () => {
    expect(passwordHint("", false)).toBeNull();
    expect(passwordHint("", true)).toEqual({ tone: "error", text: "Password is required" });
  });
});

describe("forgot password", () => {
  it("the drawn state: the success alert and the secondary 'Send the link again'", () => {
    const html = renderToStaticMarkup(
      createElement(ForgotPasswordView, { onSend: async () => ({ kind: "sent" as const }), preview: { email: "rence@gmail.com", sentTo: "rence@gmail.com" } })
    );
    expect(text(html)).toContain("If an account uses rence@gmail.com, we've sent a reset link there.");
    expect(text(html)).not.toContain("Sent.");
    expect(html).toContain('role="status"');
    expect(text(html)).toContain("Send the link again");
    expect(text(html)).toContain("Back to log in");
  });
});

describe("Remember me (plan 55-R2 addendum: kept, a deviation from board 06)", () => {
  it("unticked sends rememberMe: false; ticked sends true", () => {
    expect(loginRequestBody({ usernameOrEmail: "a@b.co", password: "pw1", rememberMe: false })).toEqual({
      usernameOrEmail: "a@b.co",
      password: "pw1",
      rememberMe: false,
    });
    expect(loginRequestBody({ usernameOrEmail: "a@b.co", password: "pw1", rememberMe: true }).rememberMe).toBe(true);
  });

  it("the box is labelled 'Remember me', unticked by default, between the password field and 'Log in'", () => {
    expect(LOGIN_COPY.rememberMe).toBe("Remember me");
    const html = renderToStaticMarkup(createElement(LoginForm, {}));
    const box = html.match(/<input[^>]*type="checkbox"[^>]*>/)?.[0] ?? "";
    expect(box).toContain('name="rememberMe"');
    expect(box).not.toMatch(/checked=""/);
    const t = text(html);
    expect(t.indexOf("Password")).toBeLessThan(t.indexOf("Remember me"));
    expect(t.indexOf("Remember me")).toBeLessThan(t.lastIndexOf("Log in"));
  });
});
