/**
 * Validation messages shared by every form, so one rule reads the same
 * wherever it appears.
 */
export const FORM_ERRORS_COPY = {
  /** A required field left blank, named by its label ("Balance"). */
  requiredField: ({ field }: { field: string }) => `${field} is required.`,
} as const;
