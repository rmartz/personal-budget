export const RECONCILE_CLOSED_MONTH_VIEW_COPY = {
  closedOn: (date: string) => `Closed ${date}`,
  inputsHeading: "Inputs",
  nothingEntered: (month: string) =>
    `Nothing was entered for ${month}, and it has ended, so it can no longer be changed.`,
  unreadable: (month: string) =>
    `${month} has closed, but its record can't be read, so it can't be shown.`,
} as const;
