import { z } from "zod";

/** FEAT-32: making and removing links. Apart from `linkRows.ts`, which every task row needs. */
export const LINK_BATCH_MAX = 100;
export const LINK_IDS_MAX = 2000;

export const LinkPairSchema = z.object({ before: z.string().min(1).max(100), after: z.string().min(1).max(100) });
/** `after` comes after `before` (task ids). */
export type LinkPair = z.infer<typeof LinkPairSchema>;
export const AddLinksRequestSchema = z.object({ links: LinkPairSchema.array().min(1).max(LINK_BATCH_MAX) });
export const LinkIdsRequestSchema = z.object({ ids: z.uuid().array().min(1).max(LINK_IDS_MAX) });
export const LinkChoicesRequestSchema = z.object({ tasks: z.string().array().min(1).max(LINK_BATCH_MAX), q: z.string().max(100).optional() });

export const TaskLinkSchema = LinkPairSchema.extend({ id: z.string() });
export type TaskLink = z.infer<typeof TaskLinkSchema>;
export const AddedLinksSchema = z.object({ links: TaskLinkSchema.array() });
export const LinkIdsSchema = z.object({ ids: z.string().array() });

export const LinkChoiceSchema = z.object({
  task_id: z.string(),
  title: z.string(),
  project_id: z.string().nullable(),
  project_title: z.string().nullable(),
  due_date: z.string().nullable(),
  assignee_username: z.string().nullable(),
  /** A circle, if it came before (or after) the asked tasks. */
  loop_before: z.boolean(),
  loop_after: z.boolean(),
});
export type LinkChoice = z.infer<typeof LinkChoiceSchema>;
export const LinkChoicesSchema = z.object({ tasks: LinkChoiceSchema.array() });
