import { describe, expect, it } from "vitest";
import contract from "@/app/contracts/api-contract.json";
import {
  CreateFeedbackRequestSchema,
  FEEDBACK_CATEGORIES,
  FEEDBACK_RULES,
  FeedbackCreatedSchema,
} from "@/app/contracts/feedback";
import {
  FEEDBACK_COPY,
  canSendFeedback,
  counterText,
  feedbackErrorText,
  feedbackFrom,
  feedbackHref,
} from "../feedback";

describe("FEAT-06 feedback matches the contract's feedback section", () => {
  const F = contract.feedback;
  it("categories, limits and the hourly cap", () => {
    expect([...FEEDBACK_CATEGORIES]).toEqual(F.categories);
    expect(FEEDBACK_RULES).toEqual({
      messageMin: F.messageMin,
      messageMax: F.messageMax,
      pageMax: F.pageMax,
      perHour: F.perHour,
    });
  });
  it("request and response schemas have exactly the contract's fields", () => {
    expect(Object.keys(CreateFeedbackRequestSchema.shape).sort()).toEqual([...F.fields.body].sort());
    expect(Object.keys(FeedbackCreatedSchema.shape).sort()).toEqual([...F.fields.created].sort());
  });
  it("the sent sentence is the BE's", () => {
    expect(FEEDBACK_COPY.sent).toBe(F.messages.received);
  });
});

describe("feedbackFrom / feedbackHref", () => {
  it("keeps app paths, with their query", () => {
    expect(feedbackFrom("/dashboard")).toBe("/dashboard");
    expect(feedbackFrom("/projects/PRJ-1?tab=board")).toBe("/projects/PRJ-1?tab=board");
  });
  it("drops anything that isn't an app path, and the Feedback page itself", () => {
    for (const bad of [null, undefined, "", "dashboard", "//evil.example", "https://x.y/", "/a b", "/\\evil", "/feedback", "/feedback?from=/x", "/" + "a".repeat(200)])
      expect(feedbackFrom(bad)).toBeUndefined();
  });
  it("the menu link carries the page, encoded", () => {
    expect(feedbackHref("/projects/PRJ-1")).toBe("/feedback?from=%2Fprojects%2FPRJ-1");
    expect(feedbackHref("/feedback")).toBe("/feedback");
    expect(feedbackHref(null)).toBe("/feedback");
  });
});

describe("message rules", () => {
  it("3 to 2,000 characters after trimming", () => {
    expect(canSendFeedback("  ab  ")).toBe(false);
    expect(canSendFeedback("abc")).toBe(true);
    expect(canSendFeedback("a".repeat(2000))).toBe(true);
    expect(canSendFeedback("a".repeat(2001))).toBe(false);
    expect(counterText("hello")).toBe("5 / 2000");
  });
  it("the request schema trims and refuses a bad page", () => {
    expect(CreateFeedbackRequestSchema.safeParse({ category: "bug", message: " ok then " }).success).toBe(true);
    expect(CreateFeedbackRequestSchema.safeParse({ category: "bug", message: "ok then", page: "http://x" }).success).toBe(false);
    expect(CreateFeedbackRequestSchema.safeParse({ category: "praise", message: "ok then" }).success).toBe(false);
  });
});

describe("feedbackErrorText", () => {
  it("404 = not available yet; 429 = the BE's sentence; else one plain sentence", () => {
    expect(feedbackErrorText({ status: 404, kind: "http", message: "Not Found" })).toBe(FEEDBACK_COPY.unavailable);
    expect(feedbackErrorText({ status: 429, kind: "http", message: "Too many requests. Try again later." })).toBe(
      "Too many requests. Try again later."
    );
    expect(feedbackErrorText({ status: 500, kind: "http", message: "SQL error at…" })).toBe(FEEDBACK_COPY.failed);
  });
});

describe("Settings → Feedback", () => {
  it("links to the Feedback page from Settings", async () => {
    const { SETTINGS_FEEDBACK_HREF } = await import("@/app/components/settings/FeedbackSection");
    expect(SETTINGS_FEEDBACK_HREF).toBe("/feedback?from=%2FprofileSettings");
  });
});
