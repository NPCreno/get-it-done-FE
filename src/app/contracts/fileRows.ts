import { z } from "zod";

/** FEAT-31: what comments and task rows say of files. Apart from `files.ts`, which only open tasks need. */
export const CommentFileSchema = z.object({
  id: z.string(),
  name: z.string(),
  mime: z.string(),
  bytes: z.number(),
  width: z.number().nullable(),
  height: z.number().nullable(),
});
export type CommentFile = z.infer<typeof CommentFileSchema>;

/** On a task row: how many, and the first image. */
export const FileSummarySchema = z.object({
  count: z.number().int(),
  images: z.number().int(),
  first: z.string().nullable(),
});
export type FileSummary = z.infer<typeof FileSummarySchema>;
