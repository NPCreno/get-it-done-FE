import { z } from "zod";

/** FEAT-34: my keyboard shortcuts. Only the changed keys; null is an action without a key. */
export const ShortcutsSchema = z.object({
  single: z.boolean(),
  tips: z.boolean(),
  keys: z.record(z.string(), z.string().nullable()),
});
export type Shortcuts = z.infer<typeof ShortcutsSchema>;
