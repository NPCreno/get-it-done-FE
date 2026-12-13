import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { isOpenRoute } from "@/lib/openRoutes";
import { RECOVERY_COPY } from "@/lib/recoveryCodes";
import { RESET_PAGE_COPY, RESET_TABS_COPY } from "@/lib/emailReset";
import { FORGOT_COPY } from "../authCopy";
import ForgotPasswordTabs from "../ForgotPasswordTabs";
import ResetPasswordView from "../ResetPasswordView";
import { metadata } from "@/app/(frontend)/(auth)/reset-password/page";

/** FEAT-02 (plan 69b §2–3): the forgot page's tabs and `/reset-password`'s states. */
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

describe("/forgot-password's tabs", () => {
  const render = (emailEnabled: boolean, method: "email" | "code") =>
    renderToStaticMarkup(createElement(ForgotPasswordTabs, { emailEnabled, method }));

  it("with email on: two tabs, 'Email me a link' first and selected by default", () => {
    const html = render(true, "email");
    expect(html.match(/role="tab"/g)).toHaveLength(2);
    const t = text(html);
    expect(t.indexOf(RESET_TABS_COPY.email)).toBeLessThan(t.indexOf(RESET_TABS_COPY.code));
    expect(html).toMatch(/aria-selected="true"[^>]*>Email me a link</);
    expect(t).toContain(FORGOT_COPY.subtitle);
    expect(t).toContain(FORGOT_COPY.send);
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-labelledby="reset-method-email"');
  });

  it("`?method=code` shows today's recovery-code form under the selected second tab", () => {
    const html = render(true, "code");
    expect(html).toMatch(/aria-selected="true"[^>]*>Use a recovery code</);
    expect(text(html)).toContain(RECOVERY_COPY.subtitle);
    expect(text(html)).not.toContain(FORGOT_COPY.subtitle);
  });

  it("with email off: exactly the recovery-code form, no tabs, and today's small print", () => {
    const html = render(false, "code");
    expect(html).not.toContain('role="tab');
    expect(text(html)).toContain(RECOVERY_COPY.subtitle);
    expect(text(html)).not.toContain(RESET_TABS_COPY.email);
    expect(text(html)).toContain(RECOVERY_COPY.smallPrint);
  });

  it("in the code tab, the small print reads 'No recovery codes? Email me a link instead.' with a link to the email tab", () => {
    const html = render(true, "code");
    const t = text(html);
    expect(t).not.toContain(RECOVERY_COPY.smallPrint);
    expect(t).toContain("No recovery codes? Email me a link instead.");
    expect(html).toMatch(/<a [^>]*href="\/forgot-password\?method=email"[^>]*>Email me a link<\/a>/);
  });

  it("after a 503, the code tab says email reset isn't available", () => {
    const html = renderToStaticMarkup(createElement(ForgotPasswordTabs, { emailEnabled: true, method: "code", preview: { unavailable: true } }));
    expect(text(html)).toContain(RESET_TABS_COPY.emailUnavailable);
    expect(RESET_TABS_COPY.emailUnavailable).toBe("Email reset isn't available right now.");
  });
});

describe("/reset-password", () => {
  it("renders nothing on the server: the token is only known after the fragment is read", () => {
    expect(renderToStaticMarkup(createElement(ResetPasswordView))).toBe("");
  });

  it("no token: 'This link isn't complete' and 'Ask for a new link' to the email tab", () => {
    const html = renderToStaticMarkup(createElement(ResetPasswordView, { preview: { token: null } }));
    const t = text(html);
    expect(t).toContain("This link isn't complete");
    expect(t).toContain("Open the link from the email again, or ask for a new one.");
    expect(t).toContain("Ask for a new link");
    expect(html).toContain('href="/forgot-password?method=email"');
    expect(html).not.toContain("<form");
  });

  it("the form: title, the two password fields, 'Save password'; no token in the markup", () => {
    const token = "sample-token-abc";
    const html = renderToStaticMarkup(createElement(ResetPasswordView, { preview: { token } }));
    const t = text(html);
    expect(t).toContain(RESET_PAGE_COPY.title);
    expect(t.indexOf(`${RESET_PAGE_COPY.password} `)).toBeLessThan(t.indexOf(`${RESET_PAGE_COPY.confirm} `));
    expect(t).toContain("Save password");
    expect(html.match(/autoComplete="new-password"/g)).toHaveLength(2);
    expect(html).not.toContain(token);
    expect(html).not.toContain("Ask for a new link");
  });

  it("a used link (400): the BE's sentence and 'Ask for a new link'", () => {
    const message = "This reset link is invalid or has expired. Ask for a new one.";
    const html = renderToStaticMarkup(createElement(ResetPasswordView, { preview: { token: "t", error: { message, newLink: true } } }));
    expect(text(html)).toContain(message);
    expect(html).toContain('role="alert"');
    expect(html).toContain('href="/forgot-password?method=email"');
  });

  it("metadata: no referrer, never indexed", () => {
    expect(metadata.referrer).toBe("no-referrer");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("is an open route (no redirect for a signed-in visitor, which would carry the fragment along)", () => {
    expect(isOpenRoute("/reset-password")).toBe(true);
    expect(isOpenRoute("/reset-passwords")).toBe(false);
  });
});
