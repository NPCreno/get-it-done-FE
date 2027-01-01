import { createContext, type ComponentType, type ReactNode, type RefObject } from "react";
import type { DescriptionHandle } from "./useDescription";

/**
 * FEAT-31: what a task gives its description so that files can be in it. The reader and the editor only know this, so a
 * project's description (which has none) doesn't load any of it.
 */
export interface FileBlockProps {
  id: string;
  alt: string;
  small: boolean;
  /** In the editor: it is selected as a whole. */
  edit?: { picked: boolean; setSmall: (small: boolean) => void };
}
/** What the editor lets others do while it is open. */
export interface FilesInEditor {
  /** At the caret, or after the block `at`. */
  insert: (files: readonly { id: string; name: string }[], at?: number | null) => void;
  /** Takes the block out; what it answers puts it back. */
  takeOut: (id: string) => () => void;
  pick: (id: string) => void;
}
export interface FilesSlot {
  /** The task's. */
  title: string;
  Block: ComponentType<FileBlockProps>;
  /** At the end of the heading line: "4 files". */
  header: ReactNode;
  /** Over the text: what wasn't added, storage. */
  top: ReactNode;
  /** Under the text: the files no line of it names. Null when there are none. */
  after: (text: string) => ReactNode;
  /** Under all of it: where to drop, and how the uploads go. */
  foot: ReactNode;
  /** The text an edit starts with: a line for every file, and none for those that are gone. */
  attach: (text: string) => string;
  /** May this one be in this task's text? */
  knows: (id: string) => boolean;
  /** Starts the uploads; answers with the ones that were let in. */
  add: (files: readonly File[]) => { id: string; name: string }[];
  open: (id: string) => void;
  /** To the trash, with Undo; out of the text that is being written. */
  remove: (id: string) => void;
  /** The description is being written. */
  onEditing: (on: boolean) => void;
  editor: RefObject<FilesInEditor | null>;
  field: RefObject<DescriptionHandle | null>;
}
/** `"unsaved"`: a new task has nowhere to put a file yet. */
export const FilesContext = createContext<FilesSlot | "unsaved" | null>(null);
export const SAVE_FIRST = "Save the task first, then add files.";
