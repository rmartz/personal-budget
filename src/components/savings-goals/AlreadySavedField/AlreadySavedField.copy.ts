export const ALREADY_SAVED_FIELD_COPY = {
  freeHint: (free: string) => `Up to ${free} is free.`,
  freeHintNone: "None of this Ledger's money is free.",
  label: "Already saved",
  overFreeWarning: (free: string) =>
    `More than the ${free} free. Free money will go below zero.`,
  overFreeWarningNone: "No money is free. Free money will go below zero.",
  overTargetError: "Can't be more than the target.",
} as const;
