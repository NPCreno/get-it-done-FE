import { z } from "zod";
import { ApiDate } from "./common";
import { CommentFileSchema } from "./fileRows";

export * from "./fileRows";

/** FEAT-31 files on tasks and comments. Compared with the contract's `files` section by a test. */
export const FILE_LIMITS = {
  maxBytes: 25 * 1024 * 1024,
  perTask: 50,
  perComment: 10,
  nameMax: 255,
  storageBytes: 5 * 1024 * 1024 * 1024,
} as const;
export const FILE_PATH_PREFIX = "tasks";
/** What may be added, by the end of its name. */
export const FILE_TYPES = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  csv: "text/csv",
} as const;
export const FILE_MESSAGES = {
  notFound: "File not found.",
  removeForbidden: "Only the person who added a file or the project owner can remove it.",
  taskFull: "A task can have up to 50 files.",
  storageFull: "Storage is full. New files can't be added until some space is free.",
  idTaken: "This file could not be added. Try again.",
} as const;

export const TaskFileSchema = CommentFileSchema.extend({
  user_id: z.string(),
  username: z.string(),
  created_at: ApiDate,
  /** In this comment; null in the description. */
  comment_id: z.string().nullable(),
  can_remove: z.boolean(),
});
export type TaskFile = z.infer<typeof TaskFileSchema>;

export const StorageSchema = z.object({ used: z.number(), limit: z.number() });
export type StorageUse = z.infer<typeof StorageSchema>;

/** `GET /task-files/task/:task_id`: in the order they read. */
export const TaskFilesSchema = z.object({ files: z.array(TaskFileSchema), storage: StorageSchema });
export type TaskFiles = z.infer<typeof TaskFilesSchema>;

export const StoredFileSchema = z.object({
  id: z.string(),
  name: z.string(),
  mime: z.string(),
  bytes: z.number(),
  created_at: ApiDate,
  task_id: z.string().nullable(),
  task_title: z.string().nullable(),
  project_id: z.string().nullable(),
  trashed: z.boolean(),
});
export type StoredFile = z.infer<typeof StoredFileSchema>;
export const MyFilesSchema = z.object({ files: z.array(StoredFileSchema), storage: StorageSchema });
export type MyFiles = z.infer<typeof MyFilesSchema>;

/** For the website's own server only: where the bytes are. */
export const FileSourceSchema = z.object({ id: z.string(), name: z.string(), mime: z.string(), bytes: z.number(), url: z.string() });
