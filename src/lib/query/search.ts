"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getActiveApiTransport } from "@/lib/apiTransport";
import { normalizeQuery, SEARCH_RULES } from "@/app/components/search/searchModel";
import { useSessionUserId } from "./queries";
import { searchSpec } from "./specs";

/** The value, once it has stopped changing for `ms`. */
function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/**
 * FEAT-20: my tasks and projects for what is typed in the search box. Asks once typing pauses
 * (`SEARCH_RULES.debounceMs`) and only from `queryMin` characters; keeps the last answer on screen while the next
 * one loads. `/demo` (a fake transport) asks nothing.
 */
export function useGlobalSearch(raw: string) {
  const id = useSessionUserId();
  const q = useDebounced(normalizeQuery(raw), SEARCH_RULES.debounceMs);
  const enabled = !!id && q.length >= SEARCH_RULES.queryMin && getActiveApiTransport() === null;
  const query = useQuery({
    ...searchSpec(id ?? "", q, SEARCH_RULES.limit),
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
  return { query, q, enabled };
}
