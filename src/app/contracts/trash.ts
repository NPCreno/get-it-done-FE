import { z } from "zod";

/**
 * FEAT-21: the trash (BE FEAT-21a). A deleted task, repeating task (delete all) or project waits here for
 * `TRASH_DAYS`, then the BE removes it for good. Compared with the contract's `trash` section by a test.
 */
export const TRASH_DAYS = 30;
export const TRASH_KINDS = ["task", "series", "project", "file"] as const;
export type TrashKind = (typeof TRASH_KINDS)[number];

export const TrashItemSchema = z.object({
  id: z.string(),
  kind: z.enum(TRASH_KINDS),
  title: z.string(),
  trashedAt: z.string(),
  purgeAt: z.string(),
  project_id: z.string().nullable(),
  /** The task's project (tasks and repeating tasks); null for a project. */
  project_title: z.string().nullable(),
  due_date: z.string().nullable(),
  /** Tasks deleted with it (repeating task, project); null for a task. */
  count: z.number().nullable(),
});
export type TrashItem = z.infer<typeof TrashItemSchema>;

export const TrashListSchema = z.object({ items: z.array(TrashItemSchema), days: z.number() });
export type TrashList = z.infer<typeof TrashListSchema>;

export const TrashRestoredSchema = z.object({
  id: z.string(),
  kind: z.enum(TRASH_KINDS),
  project_id: z.string().nullable(),
  task_id: z.string().nullable(),
  /** The repeating task's `taskTemplate_id`, for a repeating task. */
  template_id: z.string().nullable(),
});
export type TrashRestored = z.infer<typeof TrashRestoredSchema>;

/** The trash entry id a delete answer carries (`data.trash_id`), or null (older BE, a skip, /demo). */
export function trashIdOf(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const v = (data as { trash_id?: unknown }).trash_id;
  return typeof v === "string" && v.length > 0 ? v : null;
}
