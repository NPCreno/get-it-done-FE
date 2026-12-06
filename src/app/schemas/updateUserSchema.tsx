import * as yup from "yup";

/** R4 Settings → Account: the name and username. The password has its own dialog (ChangePasswordDialog). */
export const updateUserSchema = yup.object().shape({
  fullname: yup
    .string()
    .min(3, "Fullname must be at least 3 characters long")
    .max(50, "Fullname must be at most 50 characters long"),

  username: yup
    .string()
    .min(3, "Username must be at least 3 characters long")
    .max(20, "Username must be at most 20 characters long")
    .matches(
      /^[a-zA-Z0-9_]+$/,
      "Username can only contain letters, numbers, and underscores"
    ),
});
