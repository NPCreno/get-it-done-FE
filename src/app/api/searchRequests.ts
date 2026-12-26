import { apiClient } from "@/lib/apiClient";
import { SearchResultSchema } from "@/app/contracts/responses";
import { searchPath } from "./paths";

/** FEAT-20: my tasks and projects matching `q` (the BE answers empty lists under 2 characters). */
export const searchAll = (q: string, limit: number, opts?: { signal?: AbortSignal }) =>
  apiClient(searchPath(), {
    query: { q, limit },
    schema: SearchResultSchema,
    signal: opts?.signal,
    fallbackError: "Search failed",
  });
