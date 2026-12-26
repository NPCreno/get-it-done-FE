import { z } from "zod";

/**
 * ANL-01: the admin analytics answers (BE `analytics` contract section). Counts, shares and dates only: no
 * email, name, user id, IP or task text exists in any of them. A group of 1–4 people comes back with no number
 * (`null`, `small: true`) and shows as "<5". Compared with the contract by a test.
 */
export const ANALYTICS_PRESETS = [7, 30, 90] as const;
export const ANALYTICS_DAYS_DEFAULT = 30;
export const ANALYTICS_DAYS_MAX = 365;
export const MIN_GROUP = 5;
export const SIGNUP_METHODS = ["email", "google", "discord", "facebook"] as const;
export const ANALYTICS_FEATURES = ["bulletin", "legacy", "boards", "repeating", "pomodoro", "search"] as const;
export const EMAIL_KINDS = ["verify", "reset"] as const;
export const FEEDBACK_CATEGORIES = ["bug", "idea", "other"] as const;
/** Kept in step with the contract's analytics.refPattern (a test compares them). */
export const REF_PATTERN = "^[a-z0-9][a-z0-9._-]{0,39}$";

const share = z.number().min(0).max(1).nullable();
const count = z.number().int().min(0);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const RangeSchema = z.object({ from: day, to: day, days: count });
const meta = {
  range: RangeSchema,
  previousRange: RangeSchema.nullable(),
  asOf: z.string(),
  closedThrough: day.nullable(),
};

const TotalsSchema = z.object({
  users: count,
  usersAtStart: count,
  verified: count.nullable(),
  verifiedRate: share,
  signupsInRange: count,
});
const SignupDaySchema = z.object({ date: day, signups: count });
const SourceSchema = z.object({ ref: z.string(), count: count.nullable(), rate: share, groups: count.nullable() });

export const GrowthSchema = z.object({
  ...meta,
  totals: TotalsSchema,
  previousTotals: TotalsSchema.nullable(),
  series: z.array(SignupDaySchema),
  previousSeries: z.array(SignupDaySchema).nullable(),
  methods: z.array(
    z.object({ method: z.enum(SIGNUP_METHODS), count: count.nullable(), rate: share, verifiedRate: share, small: z.boolean() })
  ),
  sources: z.array(SourceSchema),
  campaigns: z.array(SourceSchema),
});

const ActiveSchema = z.object({ dau: count.nullable(), wau: count.nullable(), mau: count.nullable(), stickiness: share });
const EngagementDaySchema = z.object({
  date: day,
  dau: count.nullable(),
  wau: count.nullable(),
  mau: count.nullable(),
  tasksCreated: count,
  tasksCompleted: count,
});
const ActivationSchema = z.object({ cohort: count, activated: count, rate: share });

export const EngagementSchema = z.object({
  ...meta,
  active: ActiveSchema,
  previousActive: ActiveSchema.nullable(),
  series: z.array(EngagementDaySchema),
  previousSeries: z.array(EngagementDaySchema).nullable(),
  activation: ActivationSchema,
  previousActivation: ActivationSchema.nullable(),
  retention: z.array(
    z.object({ week: day, size: count, day1: share, day7: share, day30: share, small: z.boolean() })
  ),
  features: z.array(
    z.object({
      key: z.enum(ANALYTICS_FEATURES),
      users: count.nullable(),
      rate: share,
      count: count.nullable(),
      small: z.boolean(),
    })
  ),
});

const HealthDaySchema = z.object({
  date: day,
  loginFailed: count.nullable(),
  rateLimited: count.nullable(),
  emailSent: count.nullable(),
  emailFailed: count.nullable(),
  trashPurgeRuns: count.nullable(),
  trashPurged: count.nullable(),
});

export const HealthSchema = z.object({
  ...meta,
  series: z.array(HealthDaySchema),
  previousSeries: z.array(HealthDaySchema).nullable(),
  email: z.array(z.object({ kind: z.enum(EMAIL_KINDS), sent: count, failed: count, failRate: share })),
  runs: z.object({
    job: z.string(),
    inRange: count,
    ok: count,
    failed: count,
    latest: z.array(z.object({ startedAt: z.string(), items: count, ms: count, ok: z.boolean() })),
  }),
  storage: z.object({
    stickers: count,
    backgrounds: count,
    uploadBytes: count,
    uploadCapBytes: count,
    databaseBytes: count,
    databaseCapBytes: count,
    maxStickersPerUser: count,
  }),
});

export const FeedbackPageSchema = z.object({
  ...meta,
  total: count,
  counts: z.object({ all: count, bug: count, idea: count, other: count }),
  unread: count,
  newInRange: count,
  previousNewInRange: count.nullable(),
  items: z.array(
    z.object({
      id: z.string(),
      category: z.enum(FEEDBACK_CATEGORIES),
      message: z.string(),
      createdAt: z.string(),
      read: z.boolean(),
    })
  ),
});

export type Growth = z.infer<typeof GrowthSchema>;
export type Engagement = z.infer<typeof EngagementSchema>;
export type Health = z.infer<typeof HealthSchema>;
export type FeedbackPage = z.infer<typeof FeedbackPageSchema>;
export type AnalyticsRange = z.infer<typeof RangeSchema>;
