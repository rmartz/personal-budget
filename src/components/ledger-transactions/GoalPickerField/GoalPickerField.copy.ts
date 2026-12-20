export const GOAL_PICKER_FIELD_COPY = {
  none: "None",
  tooEarly: (name: string, startDay: string) =>
    `${name} started on ${startDay}. Pick that day or later, or None.`,
} as const;
