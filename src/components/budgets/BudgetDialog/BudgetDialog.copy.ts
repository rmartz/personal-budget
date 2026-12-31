import type { BudgetRepeat } from "@/lib/budgets/budget-repeat";

/** The days a week can start on, by number: 0 is Sunday. */
const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/** What a Budget in weeks collects each month, and why. */
const fiveWeekMonths = ({ amount }: { amount: string }) =>
  `Some months have 5 weeks, so this collects about ${amount} each month to balance on average.`;

export const BUDGET_DIALOG_COPY = {
  /** What saving another amount does to the money (#1376). */
  amountChanged: {
    lowered: "What this Budget no longer needs goes back to the Ledger.",
    raised:
      "What is left to spend goes up only with money that comes in today or later.",
  },
  amountInvalid: "Enter an amount above zero.",
  /** The amount, by how often the Budget repeats. */
  amountLabels: {
    month: "Amount per month",
    twiceMonthly: "Amount each time",
    twoWeeks: "Amount per 2 weeks",
    week: "Amount per week",
  } satisfies Record<BudgetRepeat, string>,
  cancelButton: "Cancel",
  capHint: "The most unspent money it carries over (blank for no cap).",
  capInvalid: "Enter zero or more, or leave it blank for no cap.",
  capLabel: "Carryover cap",
  capLowered:
    "Applies the next time this Budget repeats. Carried-over money above this cap then goes back to the Ledger if this Budget doesn't need it.",
  createButton: "Create budget",
  dayOfMonthInvalid: "Enter a day of the month, 1 to 31.",
  /** The 28th to the 31st are all February's last day. */
  daysFallTogether:
    "Make one of the days the 27th or earlier since February has 28 days.",
  editTitle: "Edit Budget",
  firstDayLabel: "First day of the month",
  nameLabel: "Name",
  namePlaceholder: "e.g. Eating Out",
  newDescription:
    "Each month this much of the Ledger's deposits is kept for next month's spending.",
  /** For a Budget that repeats faster than monthly (#1307). */
  newDescriptionFaster:
    "Each month enough of the Ledger's deposits is kept for next month's spending.",
  newTitle: "New Budget",
  openingFunded: (amount: string) =>
    `Starts with ${amount} of free money to spend this month.`,
  /** With a cadence of weeks, whose opening includes the buffer for longer months. */
  openingFundedAhead: ({ amount }: { amount: string }) =>
    `Starts with ${amount} of free money to last into next month.`,
  openingPartlyFunded: (available: string, asked: string) =>
    `Only ${available} is free, so it starts with that of its ${asked}.`,
  openingUnfunded: (asked: string) =>
    `Nothing is free, so it starts with none of its ${asked}.`,
  repeatChanged:
    "Applies from today and gives the Ledger what this Budget no longer needs.",
  repeatLabel: "Repeats",
  repeatOptions: {
    month: "Monthly",
    twiceMonthly: "Twice a month",
    twoWeeks: "Every 2 weeks",
    week: "Weekly",
  } satisfies Record<BudgetRepeat, string>,
  saveButton: "Save",
  savingButton: "Saving…",
  secondDayInvalid: "Enter a different day of the month, 1 to 31.",
  secondDayLabel: "Second day of the month",
  startDateInvalid: ({ first, last }: { first: string; last: string }) =>
    `Enter a date from ${first} to ${last}.`,
  startDateLabel: "Current 2 weeks started on",
  startDateNote: ({ end, start }: { end: string; start: string }) =>
    `The current 2 weeks are ${start} to ${end}.`,
  startDatePlaceholder: "Select start date",
  /** What the start under Advanced will save, on its closed line. */
  startSummary: {
    twiceMonthly: ({ first, second }: { first: string; second: string }) =>
      `Starts on the ${first} and ${second}`,
    twoWeeks: ({ day }: { day: string }) => `Every 2 weeks from ${day}`,
    week: ({ weekday }: { weekday: number }) =>
      `Weeks start on ${WEEKDAYS[weekday] ?? WEEKDAYS[1]}`,
  },
  /** What it collects each month, and why that isn't 4 weeks' worth. */
  steadyMonthly: {
    twiceMonthly: ({ amount }: { amount: string }) =>
      `Collects ${amount} a month.`,
    twoWeeks: fiveWeekMonths,
    week: fiveWeekMonths,
  },
  submitError: "The budget couldn't be saved. Try again.",
  weekdayLabel: "Weeks start on",
  weekdays: WEEKDAYS,
} as const;
