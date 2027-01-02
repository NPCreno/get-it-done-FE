import { z } from "zod";

/** FEAT-32: the task on the other side of a link. One I can't open has only `id` (the link's) and `done`. */
export const LinkedTaskSchema = z.object({
  id: z.string(),
  task_id: z.string().nullable(),
  title: z.string().nullable(),
  due_date: z.string().nullable(),
  project_id: z.string().nullable(),
  project_title: z.string().nullable(),
  done: z.boolean(),
  /** In the trash: it blocks nothing. */
  trashed: z.boolean(),
});
export type LinkedTask = z.infer<typeof LinkedTaskSchema>;

/** On a task row: what it comes after (the unfinished first, then the last finished) and before. */
export const LinkSummarySchema = z.object({
  after: LinkedTaskSchema.array(),
  before: LinkedTaskSchema.array(),
  /** When the last task it waited for was done; null while it waits. */
  ready_at: z.string().nullable(),
});
export type LinkSummary = z.infer<typeof LinkSummarySchema>;
