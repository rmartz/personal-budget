export const GOAL_PICKER_FIELD_COPY = {
  /** The empty choice of a deposit's "For" field (#981). */
  allGoals: "All goals, by priority",
  /** Why a deposit's "For" field is locked (#991). */
  earmarkFrozenHint: (moveDay: string) =>
    `Locked: a goal moved out of this ledger on ${moveDay}, so deposits dated then or earlier keep what they're for.`,
  none: "None",
  tooEarly: (name: string, startDay: string) =>
    `${name} started on ${startDay}. Pick that day or later, or None.`,
} as const;
