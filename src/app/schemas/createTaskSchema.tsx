import * as yup from "yup";
import { LIMITS } from "../contracts/common";

/** R5 (board 14): the task creator's messages. Same rules as before; the copy is the board's (and the plan's ✎ lines). */
export const TASK_MESSAGES = {
  titleRequired: "Give the task a title.",
  titleMin: "Use at least 2 characters.",
  titleMax: `Use ${LIMITS.titleMax} characters or fewer.`,
  descriptionMax: `Use ${LIMITS.descriptionMax.toLocaleString("en-US")} characters or fewer.`,
  priority: "Pick a priority.",
  status: "Pick a status.",
} as const;

export const createTaskSchema = yup.object().shape({
  title: yup
    .string()
    .required(TASK_MESSAGES.titleRequired)
    .min(LIMITS.titleMin, TASK_MESSAGES.titleMin)
    .max(LIMITS.titleMax, TASK_MESSAGES.titleMax),

  description: yup
    .string()
    .max(LIMITS.descriptionMax, TASK_MESSAGES.descriptionMax)
    .optional(),

  priority: yup
    .string()
    .required(TASK_MESSAGES.priority),

  status: yup
    .string()
    .required(TASK_MESSAGES.status),
});
