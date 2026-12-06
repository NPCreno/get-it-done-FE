import * as yup from "yup";
import { LIMITS } from "../contracts/common";

/** R5 (board 14): the task creator's messages. Same rules as before; the copy is the board's (and the plan's ✎ lines). */
export const TASK_MESSAGES = {
  titleRequired: "Give the task a title.",
  titleMin: "Use at least 2 characters.",
  titleMax: `Use ${LIMITS.titleMax} characters or fewer.`,
  descriptionMin: "Use at least 2 characters.",
  priority: "Pick a priority.",
  status: "Pick a status.",
  repeatEvery: "Pick how often it repeats.",
  repeatDays: "Pick at least one day.",
  startDate: "Pick a start date.",
} as const;

export const createTaskSchema = yup.object().shape({
  title: yup
    .string()
    .required(TASK_MESSAGES.titleRequired)
    .min(LIMITS.titleMin, TASK_MESSAGES.titleMin)
    .max(LIMITS.titleMax, TASK_MESSAGES.titleMax),

  description: yup
    .string()
    .min(2, TASK_MESSAGES.descriptionMin)
    .optional(),

  priority: yup
    .string()
    .required(TASK_MESSAGES.priority),

  status: yup
    .string()
    .required(TASK_MESSAGES.status),

  isRecurring: yup
    .boolean()
    .required(), // include this field in the schema to base conditions on

  repeat_every: yup
    .string()
    .when("isRecurring", {
      is: true,
      then: (schema) => schema.required(TASK_MESSAGES.repeatEvery),
      otherwise: (schema) => schema.optional(),
    }),

  repeat_days: yup
    .array()
    .of(yup.string().required())
    .when(["isRecurring", "repeat_every"], {
      is: (isRecurring: boolean, repeatEvery: string) =>
        isRecurring && repeatEvery === "Week",
      then: (schema) => schema.min(1, TASK_MESSAGES.repeatDays).required(TASK_MESSAGES.repeatDays),
      otherwise: (schema) => schema.optional(),
    }),

  start_date: yup
    .mixed()
    .when("isRecurring", {
      is: true,
      then: () => yup.date().typeError(TASK_MESSAGES.startDate).required(TASK_MESSAGES.startDate),
      otherwise: () => yup.mixed().nullable().optional(),
    }),
});
