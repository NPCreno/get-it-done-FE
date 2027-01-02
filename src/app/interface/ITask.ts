import type { FileSummary } from "../contracts/files";
import type { LinkSummary } from "../contracts/linkRows";
import type { CommentSummary, ProjectTask, RepeatInfo, SubTask, TaskListItem } from "../contracts/responses";

/** Component-facing task: both the user list and the project list satisfy it. */
export interface ITask extends Omit<ProjectTask, "project_id" | "position" | "subInstances" | "template_id" | "repeat" | "starred" | "starredAt" | "tags" | "comments" | "files" | "links" | "start_date"> {
  project_id: string | null;
  /** FEAT-15: a board's manual order key; only project lists send it. */
  position?: string | null;
  project_title?: TaskListItem["project_title"];
  template_id?: TaskListItem["template_id"];
  subInstances?: SubTask[] | null;
  /** BUG-10: a repeating task's series row on the project page and boards (one row per repeat). */
  repeat?: RepeatInfo | null;
  user_id?: string;
  /** FEAT-22: my own star. */
  starred?: boolean;
  starredAt?: string | null;
  /** FEAT-26: the ids of my own tags. */
  tags?: string[];
  /** FEAT-29: null without comments. */
  comments?: CommentSummary | null;
  /** FEAT-31: null without files. */
  files?: FileSummary | null;
  /** FEAT-32: null without links. */
  links?: LinkSummary | null;
  /** FEAT-33: its first day; null without one. */
  start_date?: string | null;
}
