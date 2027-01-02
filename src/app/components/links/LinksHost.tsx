"use client";
import dynamic from "next/dynamic";
import { useLinksAwake } from "@/lib/linksPanel";

const LinksDesk = dynamic(() => import("./LinksDesk"), { ssr: false });

/** FEAT-32, on every page: the picker, a task's links and what happens to them. Loaded with the first ask. */
export default function LinksHost() {
  return useLinksAwake() ? <LinksDesk /> : null;
}
