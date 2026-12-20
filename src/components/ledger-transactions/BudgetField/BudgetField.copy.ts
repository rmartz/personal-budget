export const BUDGET_FIELD_COPY = {
  label: "From Budget",
  noBudget: "None",
  tooEarly: (budgetName: string, startDay: string) =>
    `${budgetName} started on ${startDay}. Pick that day or later, or no budget.`,
} as const;
