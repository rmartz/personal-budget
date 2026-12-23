export const RECONCILE_CLOSED_MONTH_VIEW_COPY = {
  closedOn: (date: string) => `Closed ${date}`,
  inputsHeading: "Inputs",
  nothingEntered: (month: string) =>
    `Nothing was entered for ${month} before it ended.`,
  unshowable: (month: string) =>
    `${month} has ended. Its figures can't be shown right now.`,
} as const;
