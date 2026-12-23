export const GOAL_PICKER_FIELD_COPY = {
  /** The empty choice of a deposit's "For" field (#981). */
  allGoals: "Budgets first, then Goals by priority",
  /** Why a deposit's "For" field is locked (#991). */
  earmarkFrozenHint: (moveDay: string) =>
    `Locked: a Goal moved out of this Ledger on ${moveDay}.`,
  none: "None",
  tooEarly: (name: string, startDay: string) =>
    `${name} started on ${startDay}. Pick that day or later, or None.`,
} as const;
