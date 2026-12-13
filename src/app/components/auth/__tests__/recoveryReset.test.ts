import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RECOVERY_COPY, RESET_DONE } from "@/lib/recoveryCodes";
import LoginForm from "../LoginForm";
import RecoveryResetView from "../RecoveryResetView";

/** FEAT-12 (plan 68b §2): the reset page's copy and fields, and log in's success alert. */
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

describe("RecoveryResetView", () => {
  const html = renderToStaticMarkup(createElement(RecoveryResetView));

  it("title, subtitle, the four fields in order, the button and the small print", () => {
    const t = text(html);
    for (const s of [RECOVERY_COPY.title, RECOVERY_COPY.subtitle, RECOVERY_COPY.submit, RECOVERY_COPY.smallPrint, RECOVERY_COPY.back]) {
      expect(t).toContain(s);
    }
    const labels = [RECOVERY_COPY.identifier, RECOVERY_COPY.code, RECOVERY_COPY.password, RECOVERY_COPY.confirm];
    const at = labels.map((l) => t.indexOf(`${l} `));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(RECOVERY_COPY.smallPrint).toBe("No recovery codes? You can't reset your password without them yet.");
    // FEAT-02: with email reset on, the line inside the tabs instead.
    expect(`${RECOVERY_COPY.smallPrintEmailLead} ${RECOVERY_COPY.smallPrintEmailAction} ${RECOVERY_COPY.smallPrintEmailTail}`).toBe(
      "No recovery codes? Email me a link instead."
    );
  });

  it("the small print links nowhere; the only link is back to log in", () => {
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="/login"');
  });

  it("the code field takes a one-time code without autocorrect; the passwords are new-password", () => {
    expect(html).toMatch(/name="code"[^>]*autoComplete="one-time-code"|autoComplete="one-time-code"[^>]*name="code"/);
    expect(html.match(/autoComplete="new-password"/g)).toHaveLength(2);
  });
});

describe("log in after a reset", () => {
  it("shows the success alert as a status, not an error", () => {
    const html = renderToStaticMarkup(createElement(LoginForm, { preview: { notice: RESET_DONE } }));
    expect(text(html)).toContain(RESET_DONE);
    expect(html).toContain('role="status"');
    expect(html).not.toContain('role="alert"');
  });

  it("an error alert replaces it", () => {
    const html = renderToStaticMarkup(createElement(LoginForm, { preview: { notice: RESET_DONE, alert: { kind: "credentials" } } }));
    expect(text(html)).not.toContain(RESET_DONE);
  });
});
