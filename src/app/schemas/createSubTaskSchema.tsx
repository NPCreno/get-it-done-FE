import * as yup from "yup";

/** R5: the subtask messages in the task creator's voice. */
export const SUBTASK_MESSAGES = {
  titleRequired: "Give the subtask a title.",
  titleMin: "Use at least 2 characters.",
} as const;

export const createSubTaskSchema = yup.object().shape({
  title: yup
    .string()
    .required(SUBTASK_MESSAGES.titleRequired)
    .min(2, SUBTASK_MESSAGES.titleMin),
});
