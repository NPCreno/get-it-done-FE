import * as yup from "yup";

/** Board 06's email hint (R2). yup's own `email()` accepts "name@host", so the domain must also have a dot. */
const EMAIL_HINT = "Add the full address, like name@example.com.";
const FULL_ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const signUpSchema = yup.object().shape({
  fullname: yup
    .string()
    .min(3, "Fullname must be at least 3 characters long")
    .max(50, "Fullname must be at most 50 characters long")
    .required("Fullname is required"),

  username: yup
    .string()
    .min(3, "Username must be at least 3 characters long")
    .max(20, "Username must be at most 20 characters long")
    .matches(
      /^[a-zA-Z0-9_]+$/,
      "Username can only contain letters, numbers, and underscores"
    )
    .required("Username is required"),

  email: yup
    .string()
    .required("Email is required")
    .email(EMAIL_HINT)
    .matches(FULL_ADDRESS, EMAIL_HINT),

  password: yup
    .string()
    .required("Password is required")
    .min(6, "Password must be at least 6 characters long")
    .max(20, "Password must be at most 20 characters long")
    .matches(/[0-9]/, "Password must contain at least one number"),
});
