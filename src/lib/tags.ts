import { TAG_NAME_MAX, TAG_NEW_COLORS, type TagColor, type TagMatch } from "@/app/contracts/enums";
import type { Tag, TagFilter } from "@/app/contracts/responses";

/**
 * FEAT-26 tags (direction C, "Dot + name"): the pure rules. A tag is private to its user, on shared projects too; a
 * repeating task's tags belong to its series. Rows carry tag ids, the picker and quick add work with names.
 */

export interface TagRow {
  task_id: string;
  tags?: readonly string[];
}

/** Tags drawn on a row before "+N": on a list, and on a phone or a board card. */
export const TAGS_SHOWN = 3;
export const TAGS_SHOWN_SMALL = 2;
/** The filter's list gets a search box past this many tags. */
export const TAG_SEARCH_FROM = 8;

const NAME = /^(?=.*[\p{L}\p{N}])[\p{L}\p{M}\p{N} _-]{1,30}$/u;

/** A name as it is saved: no leading #, single spaces. */
export const cleanTagName = (raw: string): string => raw.normalize("NFC").replace(/\s+/g, " ").trim().replace(/^#\s*/, "");
export const isTagName = (name: string): boolean => NAME.test(name);
/** What makes two names the same tag. */
export const tagKey = (name: string): string => cleanTagName(name).toLowerCase();

/** A new tag's color, as the server picks it: the first one not used yet, else the least used. */
export function nextTagColor(used: readonly string[]): TagColor {
  const count = (c: string) => used.filter((u) => u === c).length;
  return TAG_NEW_COLORS.reduce<TagColor>((best, c) => (count(c) < count(best) ? c : best), TAG_NEW_COLORS[0]);
}

export const tagColorVar = (color: TagColor): string => `var(--tag-${color})`;

export interface NamedTag {
  name: string;
  color: TagColor;
  isNew: boolean;
}

/** Picked names with the colors they have, or will get once saved. */
export function namedTags(names: readonly string[], all: readonly Pick<Tag, "name" | "color">[]): NamedTag[] {
  const used = all.map((t) => t.color as string);
  return names.map((name) => {
    const known = all.find((t) => tagKey(t.name) === tagKey(name));
    if (known) return { name: known.name, color: known.color, isNew: false };
    const color = nextTagColor(used);
    used.push(color);
    return { name, color, isNew: true };
  });
}

/** A row's tags, in the order of my list (by name). Ids I no longer have are left out. */
export function tagsOfRow(row: Pick<TagRow, "tags">, all: readonly Tag[]): Tag[] {
  const ids = row.tags;
  return ids?.length ? all.filter((t) => ids.includes(t.id)) : [];
}

export const tagsLabel = (tags: readonly { name: string }[]): string => `Tags: ${tags.map((t) => t.name).join(", ")}.`;

export const sameTags = (a: readonly string[], b: readonly string[]): boolean => {
  const keys = new Set(a.map(tagKey));
  return keys.size === new Set(b.map(tagKey)).size && b.every((n) => keys.has(tagKey(n)));
};

// ----------------------------------------------------------------- the filter

export interface PickedTags {
  tags: readonly string[];
  match: TagMatch;
}
export const NO_TAG_FILTER: PickedTags = { tags: [], match: "all" };

export const boardTagList = (projectId: string) => `project:${projectId}:board`;

/** The list's saved filter, without tags that are gone. */
export function filterOf(filters: readonly TagFilter[], list: string, all: readonly Tag[]): PickedTags {
  const saved = filters.find((f) => f.list === list);
  if (!saved) return NO_TAG_FILTER;
  const tags = saved.tags.filter((id) => all.some((t) => t.id === id));
  return tags.length ? { tags, match: saved.match } : NO_TAG_FILTER;
}

export function passesTags(row: Pick<TagRow, "tags">, f: PickedTags): boolean {
  if (!f.tags.length) return true;
  const has = (id: string) => !!row.tags?.includes(id);
  return f.match === "any" ? f.tags.some(has) : f.tags.every(has);
}

/** How many of the list's rows have each tag. */
export function countTags(rows: readonly Pick<TagRow, "tags">[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) for (const id of r.tags ?? []) out.set(id, (out.get(id) ?? 0) + 1);
  return out;
}

export function withFilter(all: readonly TagFilter[], next: TagFilter): TagFilter[] {
  const rest = all.filter((f) => f.list !== next.list);
  return next.tags.length ? [...rest, next] : rest;
}

const pickedTags = (f: PickedTags, all: readonly Tag[]): Tag[] => f.tags.flatMap((id) => all.find((t) => t.id === id) ?? []);

/** "Tags", "Tags: errand", "Tags: errand +1". */
export function filterButtonText(f: PickedTags, all: readonly Tag[]): string {
  const [first, ...rest] = pickedTags(f, all);
  if (!first) return TAG_COPY.tags;
  return `${TAG_COPY.tags}: ${first.name}${rest.length ? ` +${rest.length}` : ""}`;
}

/** "#errand and #home", "#errand, #home or #money". */
export function filterWords(f: PickedTags, all: readonly Tag[]): string {
  const names = pickedTags(f, all).map((t) => `#${t.name}`);
  const last = names.pop();
  if (!last) return "";
  return names.length ? `${names.join(", ")} ${f.match === "any" ? "or" : "and"} ${last}` : last;
}

export const tasksText = (n: number): string => (n === 1 ? "1 task" : `${n} tasks`);
export const showTasksText = (n: number): string => `Show ${tasksText(n)}`;
export const usedText = (n: number, max: number): string => `${n} of ${max} used`;

/** "24 tasks in 5 projects"; tasks without a project count as one more place only in the number of tasks. */
export function taggedSummary(rows: readonly { project_id: string | null }[]): string {
  const projects = new Set(rows.flatMap((r) => r.project_id ?? [])).size;
  if (!projects) return tasksText(rows.length);
  return `${tasksText(rows.length)} in ${projects === 1 ? "1 project" : `${projects} projects`}`;
}

/** Tags whose name holds the query, those that start with it first. */
export function matchTags<T extends { name: string }>(query: string, all: readonly T[]): T[] {
  const q = tagKey(query);
  if (!q) return [...all];
  const at = (t: T) => t.name.toLowerCase().indexOf(q);
  return all.filter((t) => at(t) >= 0).sort((a, b) => Number(at(a) > 0) - Number(at(b) > 0));
}

/** The name "Create" would give a new tag; null when it is one already or can't be a name. */
export function newTagName(query: string, taken: readonly { name: string }[]): string | null {
  const name = cleanTagName(query);
  return isTagName(name) && !taken.some((t) => tagKey(t.name) === tagKey(name)) ? name : null;
}

/** What to say about a typed name that can't be used; null when it can. */
export function tagNameProblem(raw: string, others: readonly { name: string }[]): string | null {
  const name = cleanTagName(raw);
  if (!isTagName(name)) return TAG_COPY.badName;
  return others.some((t) => tagKey(t.name) === tagKey(name)) ? TAG_COPY.nameTaken : null;
}

export const TAG_COPY = {
  tags: "Tags",
  filterTitle: "Filter by tag",
  clear: "Clear",
  clearFilter: "Clear filter",
  whenTwo: "When 2 or more are picked",
  hasAll: "Has all",
  hasAny: "Has any",
  search: "Search tags",
  searchOrCreate: "Search or create tag",
  add: "+ Tag",
  addHint: "+ Tag · or type +errand in quick add",
  done: "Done",
  manage: "Manage in Settings",
  full: "Remove one to add another.",
  nameMax: `${TAG_NAME_MAX} characters max`,
  badName: `Use 1 to ${TAG_NAME_MAX} letters, numbers, spaces, - or _.`,
  nameTaken: "You already have a tag with this name.",
  addedHidden: "Added. The tag filter hides it here.",
  noneHere: "No task here has the picked tags.",
  filterFailed: "Couldn’t save the filter. Check your connection.",
  private: "Only you can see your tags, even on shared projects.",
  noneYet: "No tags yet. Add one in a task, or type +errand in quick add.",
} as const;
