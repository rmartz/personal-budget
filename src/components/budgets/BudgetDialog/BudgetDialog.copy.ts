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

/** For a monthly amount exact to the cent, so without "about". */
const collectsMonthly = ({ amount }: { amount: string }) =>
  `Collects ${amount} a month.`;

/** What a Budget in weeks collects each month, and why. */
const fiveWeekMonths = ({ amount }: { amount: string }) =>
  `Some months have 5 weeks, so this collects about ${amount} each month to balance on average.`;

export const BUDGET_DIALOG_COPY = {
  amountInvalid: "Enter an amount above zero.",
  /** The amount, by how often the Budget repeats. */
  amountLabels: {
    month: "Amount per month",
    sixMonths: "Amount per 6 months",
    threeMonths: "Amount per 3 months",
    twiceMonthly: "Amount each time",
    twoWeeks: "Amount per 2 weeks",
    week: "Amount per week",
    year: "Amount per year",
  } satisfies Record<BudgetRepeat, string>,
  cancelButton: "Cancel",
  capHint: "The most unspent money it carries over (blank for no cap).",
  capInvalid: "Enter zero or more, or leave it blank for no cap.",
  capLabel: "Carryover cap",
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
  /** For a Budget whose amount isn't for a month (#1307, #1392). */
  newDescriptionNotMonthly:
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
  repeatChanged: "Applies from today and leaves past months as they are.",
  repeatLabel: "Repeats",
  repeatOptions: {
    month: "Monthly",
    sixMonths: "Every 6 months",
    threeMonths: "Every 3 months",
    twiceMonthly: "Twice a month",
    twoWeeks: "Every 2 weeks",
    week: "Weekly",
    year: "Yearly",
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
  /** What it collects each month and, for weeks, why it isn't 4 weeks' worth. */
  steadyMonthly: {
    sixMonths: collectsMonthly,
    threeMonths: collectsMonthly,
    twiceMonthly: collectsMonthly,
    twoWeeks: fiveWeekMonths,
    week: fiveWeekMonths,
    year: collectsMonthly,
  },
  submitError: "The budget couldn't be saved. Try again.",
  weekdayLabel: "Weeks start on",
  weekdays: WEEKDAYS,
} as const;
