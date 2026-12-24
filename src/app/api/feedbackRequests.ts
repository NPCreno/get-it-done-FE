import { apiClient } from "@/lib/apiClient";
import { CreateFeedbackRequestSchema, FeedbackCreatedSchema, type CreateFeedbackRequest } from "../contracts/feedback";
import { feedbackPath } from "./paths";

/** FEAT-06: 201 with the BE's thank-you sentence; a 429 brings the BE's wait message. */
export const postFeedback = (body: CreateFeedbackRequest) =>
  apiClient(feedbackPath(), {
    method: "POST",
    body,
    requestSchema: CreateFeedbackRequestSchema,
    schema: FeedbackCreatedSchema,
    fallbackError: "Couldn't send your feedback. Try again in a minute.",
  });
