"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { hasFiles, useFilesAwake } from "@/lib/filesPanel";

const FilesDesk = dynamic(() => import("./FilesDesk"), { ssr: false });

/** FEAT-31, on every page: what files need outside an open task. Loaded with the first file that is held over the page. */
export default function FilesHost() {
  const awake = useFilesAwake();
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      setHeld(true);
      if (e.defaultPrevented || (e.target instanceof Element && e.target.closest("input[type=file]"))) return;
      // Beside every place for it: the browser would leave the app for the file.
      e.preventDefault();
      if (e.type === "dragover" && e.dataTransfer) e.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("dragover", over);
    window.addEventListener("drop", over);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", over);
    };
  }, []);
  return awake || held ? <FilesDesk /> : null;
}
