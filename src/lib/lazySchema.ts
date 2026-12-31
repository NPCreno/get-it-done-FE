import { validateYupSchema, yupToFormErrors, type FormikErrors, type FormikValues } from "formik";

/** Formik's `validate` for a yup schema that is loaded on first use, so yup stays out of a page's first load. */
export function lazySchema<V extends FormikValues>(load: () => Promise<unknown>) {
  return async (values: V): Promise<FormikErrors<V>> => {
    const schema = await load();
    try {
      await validateYupSchema(values, schema);
      return {};
    } catch (error) {
      if ((error as Error)?.name === "ValidationError") return yupToFormErrors<V>(error);
      throw error;
    }
  };
}
