import { describe, expect, it } from "vitest";
import contract from "../api-contract.json";
import {
  ANALYTICS_DAYS_DEFAULT,
  ANALYTICS_DAYS_MAX,
  ANALYTICS_FEATURES,
  EMAIL_KINDS,
  EngagementSchema,
  FEEDBACK_CATEGORIES,
  FeedbackPageSchema,
  GrowthSchema,
  HealthSchema,
  MIN_GROUP,
  REF_PATTERN,
  SIGNUP_METHODS,
} from "../analytics";

const A = contract.analytics;
const keysOf = (s: { shape: Record<string, unknown> }) => Object.keys(s.shape).sort();
const el = (s: unknown) => (s as { unwrap?: () => unknown }).unwrap?.() ?? s;
const inner = (s: unknown) => {
  const a = el(s) as { element?: unknown };
  return (a.element ?? a) as { shape: Record<string, unknown> };
};

describe("analytics contract (ANL-01)", () => {
  it("matches the BE's lists and limits", () => {
    expect([...SIGNUP_METHODS]).toEqual(A.signupMethods);
    expect([...ANALYTICS_FEATURES]).toEqual(A.features);
    expect([...EMAIL_KINDS]).toEqual(A.emailKinds);
    expect([...FEEDBACK_CATEGORIES]).toEqual(contract.feedback.categories);
    expect(ANALYTICS_DAYS_DEFAULT).toBe(A.daysDefault);
    expect(ANALYTICS_DAYS_MAX).toBe(A.daysMax);
    expect(MIN_GROUP).toBe(A.minGroup);
    expect(REF_PATTERN).toBe(A.refPattern);
  });

  it("each schema has exactly the contract's fields", () => {
    expect(keysOf(GrowthSchema)).toEqual([...A.fields.growth].sort());
    expect(keysOf(EngagementSchema)).toEqual([...A.fields.engagement].sort());
    expect(keysOf(HealthSchema)).toEqual([...A.fields.health].sort());
    expect(keysOf(FeedbackPageSchema)).toEqual([...A.fields.feedback].sort());
    const G = GrowthSchema.shape;
    expect(keysOf(G.range)).toEqual([...A.fields.range].sort());
    expect(keysOf(G.totals)).toEqual([...A.fields.totals].sort());
    expect(keysOf(inner(G.series))).toEqual([...A.fields.growthDay].sort());
    expect(keysOf(inner(G.methods))).toEqual([...A.fields.method].sort());
    expect(keysOf(inner(G.sources))).toEqual([...A.fields.source].sort());
    const E = EngagementSchema.shape;
    expect(keysOf(E.active)).toEqual([...A.fields.active].sort());
    expect(keysOf(E.activation)).toEqual([...A.fields.activation].sort());
    expect(keysOf(inner(E.retention))).toEqual([...A.fields.cohort].sort());
    expect(keysOf(inner(E.features))).toEqual([...A.fields.feature].sort());
    expect(keysOf(inner(E.series))).toEqual([...A.fields.engagementDay].sort());
    const H = HealthSchema.shape;
    expect(keysOf(inner(H.series))).toEqual([...A.fields.healthDay].sort());
    expect(keysOf(inner(H.email))).toEqual([...A.fields.email].sort());
    expect(keysOf(H.runs)).toEqual([...A.fields.runs].sort());
    expect(keysOf(inner(H.runs.shape.latest))).toEqual([...A.fields.run].sort());
    expect(keysOf(H.storage)).toEqual([...A.fields.storage].sort());
    expect(keysOf(inner(FeedbackPageSchema.shape.items))).toEqual([...A.fields.feedbackItem].sort());
  });

  it("strips anything extra the BE might send", () => {
    const parsed = FeedbackPageSchema.shape.items.parse([
      { id: "f1", category: "bug", message: "m", createdAt: "2026-12-26T00:00:00.000Z", read: false, user_id: "u", page: "/x" },
    ]);
    expect(Object.keys(parsed[0]).sort()).toEqual(["category", "createdAt", "id", "message", "read"]);
  });
});
