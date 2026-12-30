interface NeededAmounts {
  amount: string;
  month: string;
  nextAmount: string;
  nextMonth: string;
}

// No-break spaces keep each month with its amount when the line wraps.
const months = ({ amount, month, nextAmount, nextMonth }: NeededAmounts) =>
  `${month}\u00a0${amount} · ${nextMonth}\u00a0${nextAmount}`;

export const DEPOSITS_NEEDED_LINE_COPY = {
  bills: (amounts: NeededAmounts) =>
    `Deposits needed for Bills: ${months(amounts)}`,
  budgets: (amounts: NeededAmounts) =>
    `Deposits needed for Budgets: ${months(amounts)}`,
} as const;
