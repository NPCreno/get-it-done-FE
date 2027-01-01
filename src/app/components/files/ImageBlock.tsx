"use client";
import { useRef, useState, type ReactNode } from "react";
import { Play } from "lucide-react";
import { fileHref, fileSays, sizeText } from "@/lib/files";
import { cn } from "@/lib/utils";
import { RING, pictureSrc, type ViewFile } from "./parts";

/** Before its size is known. */
const UNKNOWN = { width: 1200, height: 800 };
/** A very tall picture is cut; the large view has all of it. */
const MOST_HEIGHT = 720;

/**
 * FEAT-31: a picture in a text: as wide as it is, at most as wide as the text; `small` is half the width. A GIF stands
 * still until it is played.
 */
export function ImageBlock({
  file,
  alt,
  small,
  compact,
  onOpen,
  over,
  buttons,
  outline,
}: {
  file: ViewFile;
  alt?: string;
  small?: boolean;
  /** In a comment. */
  compact?: boolean;
  /** A click on it; without this it is only a picture. */
  onOpen?: () => void;
  /** Drawn over it (an upload). */
  over?: ReactNode;
  /** Its corner buttons. */
  buttons?: ReactNode;
  outline?: "picked" | "failed";
}) {
  const [broken, setBroken] = useState(false);
  const [playing, setPlaying] = useState(false);
  const open = useRef<HTMLButtonElement>(null);
  const { width, height } = file.width && file.height ? { width: file.width, height: file.height } : UNKNOWN;
  const gif = file.mime === "image/gif";
  const says = fileSays({ ...file, name: alt || file.name }, file.username);
  const src = gif && playing ? fileHref(file.id) : gif ? fileHref(file.id, "text") : pictureSrc(file.id, "text");
  const img = broken ? (
    <span className="grid size-full place-items-center bg-surface-sunken p-2 text-center text-[13px] leading-5 text-secondary">Couldn&apos;t load {file.name}</span>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- behind the session; the website makes its sizes
    <img alt={onOpen ? "" : says} src={gif && over ? pictureSrc(file.id, "text") : src} width={width} height={height} draggable={false} loading="lazy" onError={() => setBroken(true)} className="size-full object-cover" />
  );
  return (
    <figure
      // Half the text's width, or all of it and never wider than the picture is.
      style={{ width: small ? "50%" : `min(100%, ${Math.max(compact ? 120 : 160, compact ? Math.min(width, 320) : width)}px)` }}
      className="group/file my-1.5 min-w-0"
    >
      <div
        className={cn(
          "relative rounded-[10px]",
          outline === "picked" && "outline outline-[3px] outline-offset-2 outline-[color:var(--text-primary)]",
          outline === "failed" && "outline-dashed outline-2 outline-offset-2 outline-[color:var(--text-primary)]"
        )}
      >
        <div style={{ aspectRatio: `${width} / ${height}`, maxHeight: compact ? 240 : MOST_HEIGHT, minHeight: over ? 110 : 48 }} className="relative w-full overflow-hidden rounded-[10px] border border-border bg-surface-sunken">
          {onOpen ? (
            <button ref={open} type="button" data-file-open="" aria-label={`Open ${says}`} onClick={onOpen} className={cn("absolute inset-0 block cursor-zoom-in rounded-[10px]", RING, "focus-visible:-outline-offset-2")}>
              {img}
            </button>
          ) : (
            img
          )}
          {gif && !over && !broken ? (
            playing ? null : (
              <button
                type="button"
                aria-label={`Play ${file.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setPlaying(true);
                  open.current?.focus();
                }}
                className={cn("absolute left-1/2 top-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white", RING)}
              >
                <Play aria-hidden="true" strokeWidth={2} className="size-6 translate-x-0.5 fill-current" />
              </button>
            )
          ) : null}
          {over}
        </div>
        {buttons}
      </div>
      {compact ? null : (
        <figcaption className="mt-1 truncate text-[11px] leading-4 text-secondary" title={file.name}>
          {file.name} · {sizeText(file.bytes)}
        </figcaption>
      )}
    </figure>
  );
}
