import type { ApiFailure } from "@/lib/apiClient";
import { FEEDBACK_PAGE_PATTERN, FEEDBACK_RULES, type FeedbackCategory } from "@/app/contracts/feedback";

/** FEAT-06: the Feedback page's copy and pure rules (tested in `src/lib/__tests__/feedback.test.ts`). */
export const FEEDBACK_COPY = {
  title: "Send feedback",
  intro: "Found a bug or have an idea? Tell us here. Every message is read.",
  categoryLegend: "What is it about?",
  categories: { bug: "Something's broken", idea: "An idea", other: "Something else" } satisfies Record<FeedbackCategory, string>,
  messageLabel: "Your message",
  placeholders: {
    bug: "What happened, and what did you expect?",
    idea: "What would make Get It Done better for you?",
    other: "Tell us anything.",
  } satisfies Record<FeedbackCategory, string>,
  tooShort: `Write at least ${FEEDBACK_RULES.messageMin} characters.`,
  send: "Send feedback",
  sending: "Sending…",
  sent: "Thanks! Your feedback was sent.",
  sendAnother: "Send more feedback",
  back: "Back to where I was",
  unavailable: "Feedback isn't available yet. Try again after the next update.",
  failed: "Couldn't send your feedback. Try again in a minute.",
} as const;

export const FEEDBACK_PATH = "/feedback";

/** A `from` value we keep: an app path (no `//`, no host, no spaces), not the Feedback page itself. */
export function feedbackFrom(raw: string | null | undefined): string | undefined {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > FEEDBACK_RULES.pageMax) return undefined;
  if (!FEEDBACK_PAGE_PATTERN.test(raw) || raw.startsWith("//") || raw.includes("\\")) return undefined;
  const path = raw.split(/[?#]/)[0];
  if (path === FEEDBACK_PATH || path.startsWith(`${FEEDBACK_PATH}/`)) return undefined;
  return raw;
}

/** The account menu's link: carries the current page so the feedback says where it came from. */
export function feedbackHref(pathname: string | null | undefined): string {
  const from = feedbackFrom(pathname);
  return from ? `${FEEDBACK_PATH}?from=${encodeURIComponent(from)}` : FEEDBACK_PATH;
}

/** The message's length as the BE counts it (after trimming). */
export const trimmedLength = (message: string) => message.trim().length;

export function canSendFeedback(message: string): boolean {
  const n = trimmedLength(message);
  return n >= FEEDBACK_RULES.messageMin && n <= FEEDBACK_RULES.messageMax;
}

export const counterText = (message: string) => `${message.length} / ${FEEDBACK_RULES.messageMax}`;

/** 404: a backend from before FEAT-06. 429: the BE's own wait sentence. Anything else: one plain sentence. */
export function feedbackErrorText(failure: Pick<ApiFailure, "status" | "message" | "kind">): string {
  if (failure.status === 404) return FEEDBACK_COPY.unavailable;
  if (failure.status === 429 && failure.message) return failure.message;
  return FEEDBACK_COPY.failed;
}
