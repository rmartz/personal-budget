export const ALREADY_SAVED_FIELD_COPY = {
  freeHint: (free: string) =>
    `Money this ledger already holds that no goal does. Up to ${free} is free.`,
  freeHintNone:
    "Money this ledger already holds that no goal does. None of it is free right now.",
  label: "Already saved",
  overFreeWarning: (free: string) =>
    `This is more than the ${free} free in this ledger, so the ledger's free money will go below zero.`,
  overFreeWarningNone:
    "None of this ledger's money is free, so its free money will go below zero.",
  overTargetError: "Can't be more than the target.",
} as const;
