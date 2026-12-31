import * as yup from "yup";
import { SUBTASK_MESSAGES } from "@/app/components/subtasks/subtaskMessages";

export const createSubTaskSchema = yup.object().shape({
  title: yup
    .string()
    .required(SUBTASK_MESSAGES.titleRequired)
    .min(2, SUBTASK_MESSAGES.titleMin),
});
