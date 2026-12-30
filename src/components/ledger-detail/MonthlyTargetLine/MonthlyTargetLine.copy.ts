interface TargetAmounts {
  amount: string;
  month: string;
  nextAmount: string;
  nextMonth: string;
}

// No-break spaces keep each month with its amount when the line wraps.
const months = ({ amount, month, nextAmount, nextMonth }: TargetAmounts) =>
  `${month}\u00a0${amount} · ${nextMonth}\u00a0${nextAmount}`;

export const MONTHLY_TARGET_LINE_COPY = {
  bills: (amounts: TargetAmounts) =>
    `Monthly target for Bills: ${months(amounts)}`,
  budgets: (amounts: TargetAmounts) =>
    `Monthly target for Budgets: ${months(amounts)}`,
} as const;
