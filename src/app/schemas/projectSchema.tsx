import * as yup from "yup";
import { LIMITS } from "../contracts/common";

export const projectSchema = yup.object().shape({
  title: yup
    .string()
    .min(2, "Title must be at least 2 characters long")
    .required("Title is required"),

  description: yup
    .string()
    .max(LIMITS.descriptionMax, `Use ${LIMITS.descriptionMax.toLocaleString("en-US")} characters or fewer.`)
    .optional(),

  color: yup.string().required("Color is required"),
});
