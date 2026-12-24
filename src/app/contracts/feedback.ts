import { z } from "zod";

/** FEAT-06: the rules of `POST /feedback`, compared with the contract's `feedback` section by a test. */
export const FEEDBACK_CATEGORIES = ["bug", "idea", "other"] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_RULES = {
  messageMin: 3,
  messageMax: 2000,
  pageMax: 200,
  perHour: 10,
} as const;

/** An app path (`/dashboard`): a leading slash, no host, no spaces. */
export const FEEDBACK_PAGE_PATTERN = /^\/[^\s]*$/;

export const CreateFeedbackRequestSchema = z.object({
  category: z.enum(FEEDBACK_CATEGORIES),
  message: z.string().trim().min(FEEDBACK_RULES.messageMin).max(FEEDBACK_RULES.messageMax),
  page: z.string().max(FEEDBACK_RULES.pageMax).regex(FEEDBACK_PAGE_PATTERN).optional(),
});
export type CreateFeedbackRequest = z.infer<typeof CreateFeedbackRequestSchema>;

/** 201 data: the stored row's id and time. */
export const FeedbackCreatedSchema = z.object({ id: z.string(), createdAt: z.string() });
export type FeedbackCreated = z.infer<typeof FeedbackCreatedSchema>;
