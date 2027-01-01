"use client";
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { Download, Ellipsis, Expand } from "lucide-react";
import type { FileBlockProps } from "@/app/components/richText/filesSlot";
import { Button } from "@/app/components/ui/button";
import { Menu, MenuItem } from "@/app/components/ui/menu";
import type { TaskFile } from "@/app/contracts/files";
import { uploads } from "@/lib/fileUploads";
import { downloadHref, isImage } from "@/lib/files";
import { cn } from "@/lib/utils";
import { ImageBlock } from "./ImageBlock";
import { FileCard, RING, UploadOverImage, UploadRow, useUpload } from "./parts";

export interface TaskFilesHere {
  /** Undefined until they are loaded. */
  files: readonly TaskFile[] | undefined;
  open: (id: string) => void;
  remove: (id: string) => void;
  putBack: (id: string) => void;
  copyLink: (id: string) => void;
  describe: (id: string, alt: string) => void;
}
export const TaskFilesContext = createContext<TaskFilesHere | null>(null);

const ICON = cn("grid size-9 place-items-center rounded-lg bg-black/60 text-white hover:bg-black/80", RING);
/** On hover and focus; always on a screen without hover. */
const CORNER = "absolute right-2 top-2 z-[1] flex gap-1 opacity-0 transition-opacity duration-fast group-focus-within/file:opacity-100 group-hover/file:opacity-100 has-[[data-state=open]]:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100";
const TOOL =
  "inline-flex h-[34px] items-center rounded-[7px] px-2.5 text-[13px] font-semibold leading-5 no-underline hover:bg-[color:color-mix(in_srgb,var(--surface-raised)_18%,transparent)] focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current disabled:opacity-60";

/** FEAT-31: a file where its line is in a description. */
export function FileBlock({ id, alt, small, edit }: FileBlockProps) {
  const t = useContext(TaskFilesContext);
  const up = useUpload(id);
  const box = useRef<HTMLDivElement>(null);
  const editing = edit !== undefined;
  // The editor listens to the keys over its whole text: one pressed on a button here is the button's.
  useEffect(() => {
    const el = box.current;
    if (!el || !editing) return;
    const keep = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && (e.target as Element).closest("button, a")) e.stopPropagation();
    };
    el.addEventListener("keydown", keep);
    return () => el.removeEventListener("keydown", keep);
  });
  if (!t) return null;
  const file = t.files?.find((f) => f.id === id) ?? uploads.arrived(id);
  const words = alt && file && alt !== file.name ? alt : undefined;

  let block: ReactNode;
  if (up) {
    const drop = () => t.remove(id);
    block = isImage(up.mime) ? (
      <ImageBlock file={up} small={small} over={<UploadOverImage up={up} onRemove={drop} />} outline={up.state === "failed" ? "failed" : edit?.picked ? "picked" : undefined} />
    ) : (
      <Ringed on={!!edit?.picked}>
        <UploadRow up={up} onRemove={drop} />
      </Ringed>
    );
  } else if (!file) {
    // Gone for the reader; in the editor its line is still there.
    if (!t.files) block = <div aria-hidden="true" className="my-1.5 h-[52px] animate-pulse rounded-[10px] bg-surface-sunken motion-reduce:animate-none" />;
    else if (!edit) return null;
    else
      block = (
        <Ringed on={edit.picked}>
          <div className="flex min-h-12 items-center gap-2 rounded-[10px] border border-dashed border-border-strong px-3 text-[13px] leading-5 text-secondary">
            <span className="min-w-0 flex-1 truncate">{alt || "File"} was removed</span>
            <Button variant="text" size="sm" onClick={() => t.putBack(id)}>
              Put back
            </Button>
          </div>
        </Ringed>
      );
  } else {
    const image = isImage(file.mime);
    const tools = edit?.picked ? <Tools file={file} image={image} small={small} setSmall={edit.setSmall} /> : null;
    block = image ? (
      <ImageBlock
        file={file}
        alt={words}
        small={small}
        outline={edit?.picked ? "picked" : undefined}
        onOpen={edit ? undefined : () => t.open(id)}
        buttons={
          edit ? (
            tools
          ) : (
            <div className={CORNER}>
              <button type="button" aria-label={`Open ${file.name}`} title="Open" tabIndex={-1} onClick={() => t.open(id)} className={ICON}>
                <Expand aria-hidden="true" strokeWidth={2} className="size-4" />
              </button>
              <a href={downloadHref(id)} download={file.name} aria-label={`Download ${file.name}`} title="Download" className={ICON}>
                <Download aria-hidden="true" strokeWidth={2} className="size-4" />
              </a>
              <Options file={file} alt={alt} image />
            </div>
          )
        }
      />
    ) : (
      <Ringed on={!!edit?.picked}>
        <FileCard file={file} still={editing} menu={edit ? undefined : <Options file={file} alt={alt} />} />
        {tools}
      </Ringed>
    );
  }
  return (
    <div ref={box} data-file-block={id} className="scroll-my-4 cursor-default">
      {block}
    </div>
  );
}

const Ringed = ({ on, children }: { on: boolean; children: ReactNode }) => (
  <div className={cn("relative my-1.5 rounded-[10px]", on && "outline outline-[3px] outline-offset-2 outline-[color:var(--text-primary)]")}>{children}</div>
);

/** Over a selected block. */
function Tools({ file, image, small, setSmall }: { file: TaskFile; image: boolean; small: boolean; setSmall: (small: boolean) => void }) {
  const t = useContext(TaskFilesContext)!;
  return (
    <div
      role="toolbar"
      aria-label={file.name}
      // The focus stays in the text.
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      tabIndex={-1}
      className={cn("absolute z-[3] flex items-center whitespace-nowrap rounded-[10px] bg-[var(--text-primary)] p-1 text-[var(--surface-raised)] shadow-overlay", image ? "left-2 top-2" : "left-0 top-full mt-1.5")}
    >
      <button type="button" className={TOOL} onClick={() => t.open(file.id)}>
        Open
      </button>
      <a href={downloadHref(file.id)} download={file.name} className={TOOL}>
        Download
      </a>
      {image ? (
        <button type="button" className={TOOL} onClick={() => setSmall(!small)}>
          {small ? "Full" : "Small"}
        </button>
      ) : null}
      <button type="button" className={TOOL} disabled={!file.can_remove} title={file.can_remove ? undefined : onlyBy(file)} onClick={() => t.remove(file.id)}>
        Remove
      </button>
    </div>
  );
}

const onlyBy = (file: TaskFile) => `Only ${file.username} or the owner can remove it`;

function Options({ file, alt, image }: { file: TaskFile; alt: string; image?: boolean }) {
  const t = useContext(TaskFilesContext)!;
  const label = `Options for ${file.name}`;
  return (
    <Menu
      trigger={
        image ? (
          <button type="button" aria-label={label} title="More" className={ICON}>
            <Ellipsis aria-hidden="true" strokeWidth={2} className="size-4" />
          </button>
        ) : (
          <Button variant="ghost" size="icon" aria-label={label} className="text-secondary">
            <Ellipsis aria-hidden="true" strokeWidth={2} />
          </Button>
        )
      }
    >
      <MenuItem onSelect={() => t.copyLink(file.id)}>Copy link</MenuItem>
      {image ? <MenuItem onSelect={() => t.describe(file.id, alt === file.name ? "" : alt)}>Describe image</MenuItem> : null}
      <MenuItem destructive={file.can_remove} disabled={!file.can_remove} onSelect={() => t.remove(file.id)}>
        {file.can_remove ? "Remove" : `Remove · only ${file.username} or the owner`}
      </MenuItem>
    </Menu>
  );
}
