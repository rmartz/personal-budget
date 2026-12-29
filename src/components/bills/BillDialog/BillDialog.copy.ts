import type { BillRepeat } from "@/lib/bills/bill-repeat";

export const BILL_DIALOG_COPY = {
  amountInvalid: "Enter an amount above zero.",
  amountLabel: "Amount",
  cancelButton: "Cancel",
  createButton: "Create bill",
  editTitle: "Edit Bill",
  firstDueBeforeToday: "The first payment can't be due before today.",
  firstDueInvalid: "Enter a date.",
  firstDueLabel: "First due",
  fixedHint: "Its payments are never marked as estimates.",
  fixedLabel: "Same every time",
  ledgerLabel: "Ledger",
  ledgerPlaceholder: "Choose a Ledger",
  nameLabel: "Name",
  namePlaceholder: "e.g. Car Insurance",
  newDescription:
    "Each payment is written to the Ledger ahead of its due day. The Ledger sets money aside for it every month.",
  newTitle: "New Bill",
  repeatLabel: "Repeats",
  repeatOptions: {
    halfYear: "Every 6 months",
    month: "Monthly",
    quarter: "Quarterly",
    twiceMonthly: "Twice a month",
    twoWeeks: "Every 2 weeks",
    week: "Weekly",
    year: "Yearly",
  } satisfies Record<BillRepeat, string>,
  replansPayments: ({ edited }: { edited: number }) =>
    edited === 0
      ? "Upcoming payments will be re-planned, including any you skipped."
      : `Upcoming payments will be re-planned, including any you skipped and ${String(edited)} you edited.`,
  saveButton: "Save",
  savingButton: "Saving…",
  secondDayInvalid: "Enter a different day of the month, 1 to 31.",
  secondDayLabel: "Second day of the month",
  setAsideAboveCap: ({ amount }: { amount: string }) =>
    `This Bill holds at most ${amount}.`,
  setAsideAboveFree: ({ amount }: { amount: string }) =>
    `Only ${amount} of the Ledger's money is free.`,
  setAsideLabel: "Already set aside",
  submitError: "The Bill couldn't be saved. Try again.",
} as const;
