export const GOAL_PICKER_FIELD_COPY = {
  /** The empty choice of a deposit's "For" field (#981). */
  allGoals: "All goals, by priority",
  none: "None",
  tooEarly: (name: string, startDay: string) =>
    `${name} started on ${startDay}. Pick that day or later, or None.`,
} as const;
