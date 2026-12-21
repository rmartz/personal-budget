export const ALREADY_SAVED_FIELD_COPY = {
  freeHint: (free: string) =>
    `Money this ledger already holds that no goal does. Up to ${free} is free.`,
  label: "Already saved (optional)",
  noneFree: "This ledger has no free money to set aside for it.",
  overFreeError: (free: string) => `Only ${free} is free in this ledger.`,
  overTargetError: "Can't be more than the target.",
} as const;
