export const BUDGET_LIST_ITEM_COPY = {
  capLabel: (cap: string) => `Carryover cap ${cap}`,
  capValueText: (percent: number, cap: string) =>
    `${percent.toString()}% of its ${cap} carryover cap`,
  carriedOverLabel: ({ amount }: { amount: string }) =>
    `${amount} carried over`,
  collectingLabel: (amount: string) => `${amount} set aside for next month`,
  comesOffNextPeriod: ({ day }: { day: string }) =>
    `Comes off the next amount on ${day}`,
  /** When it spent more ahead than its next period's whole amount. */
  comesOffNextPeriods: ({ day }: { day: string }) =>
    `Comes off its amounts from ${day}`,
  comesOffNextWeek: "Comes off next week",
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "Its spending stays. Its unspent money goes back to the Ledger.",
  deleteConfirmTitle: "Delete budget?",
  deleteUnusedDescription:
    "Nothing was spent from it, so its money goes back to the Ledger.",
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  /** What a faster Budget holds that isn't left to spend yet (#1307). */
  keptLabel: ({ amount }: { amount: string }) =>
    `${amount} kept for later periods`,
  leftThisWeek: ({ amount }: { amount: string }) => `${amount} left this week`,
  leftThrough: ({ amount, day }: { amount: string; day: string }) =>
    `${amount} left through ${day}`,
  monthlyLabel: (amount: string) => `${amount} a month`,
  monthlyValueText: (percent: number, monthly: string) =>
    `${percent.toString()}% of next month's ${monthly}`,
  nextMonthCovered: "Next month needs nothing more",
  /** The amount for each period but a month (#1307, #1392). */
  periodLabels: {
    sixMonths: ({ amount }: { amount: string }) => `${amount} every 6 months`,
    threeMonths: ({ amount }: { amount: string }) => `${amount} every 3 months`,
    twiceMonthly: ({ amount }: { amount: string }) => `${amount} twice a month`,
    twoWeeks: ({ amount }: { amount: string }) => `${amount} every 2 weeks`,
    week: ({ amount }: { amount: string }) => `${amount} a week`,
    year: ({ amount }: { amount: string }) => `${amount} a year`,
  },
  periodSpentAhead: ({ amount }: { amount: string }) => `${amount} spent ahead`,
  // Read before the name, so a screen reader says "Budget: Eating Out".
  screenReaderPrefix: "Budget: ",
  spentAheadHint: (collected: string, spentAhead: string) =>
    `${collected} collected, less ${spentAhead} spent ahead this month`,
  spentAheadValueText: (base: string, amount: string) =>
    `${base}, less ${amount} spent ahead`,
  /** What a faster Budget collects a month, and why it isn't 4 weeks' worth. */
  steadyHints: {
    twoWeeks:
      "2 weeks is less than half a month so it collects more than twice its amount.",
    week: "Some months have 5 weeks so it collects more than 4 weeks' worth.",
  },
  steadyLabel: ({ amount }: { amount: string }) => `About ${amount} a month`,
  uncappedLabel: "No carryover cap",
} as const;
