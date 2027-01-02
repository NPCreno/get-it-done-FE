"use client";
import type { ComponentProps } from "react";
import dynamic from "next/dynamic";
import { CommentLine } from "@/app/components/comments/CommentLine";
import type { ITask } from "@/app/interface/ITask";

/** Loaded with the first task that has a link. */
const LinkLine = dynamic(() => import("./LinkLine"), { ssr: false });

/** The line under a task: what it waits for, or else its last comment. */
export function TaskLine({ task, ...rest }: Omit<ComponentProps<typeof CommentLine>, "task"> & { task: ITask }) {
  return task.links ? <LinkLine task={task} {...rest} /> : <CommentLine task={task} {...rest} />;
}
