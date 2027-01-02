import type { MonthEndDueDay } from "@/components/bills/BillDialog/bill-form-schedule";
import type { BillRepeat } from "@/lib/bills/bill-repeat";
import { formatOrdinal } from "@/lib/formatters";

export const BILL_DIALOG_COPY = {
  /**
   * What the fields under Advanced will save. $0 set aside is left out, as is
   * a due day not picked yet. `monthEndDay` is there when a shorter month moved
   * `due`.
   */
  advancedSummary: ({
    due,
    monthEndDay,
    paidFrom,
    setAside,
  }: {
    due: string | undefined;
    monthEndDay: MonthEndDueDay | undefined;
    paidFrom: string | undefined;
    setAside: string | undefined;
  }) =>
    [
      due === undefined
        ? undefined
        : monthEndDay === undefined
          ? `Due ${due}`
          : monthEndDay.kind === "kept"
            ? `Due ${due} (normally the ${formatOrdinal(monthEndDay.day)})`
            : `Due ${due} (the ${formatOrdinal(monthEndDay.day)} from now on instead of the ${formatOrdinal(monthEndDay.from)})`,
      setAside === undefined ? undefined : `${setAside} set aside`,
      paidFrom,
    ]
      .filter((part) => part !== undefined)
      .join(" · "),
  amountInvalid: "Enter an amount above zero.",
  amountLabel: "Amount",
  amountTabsLabel: "How much each payment is",
  cancelButton: "Cancel",
  createButton: "Create bill",
  deleteButton: "Delete bill",
  dueDatePlaceholder: "Select due date",
  editTitle: "Edit Bill",
  estimatedAmountHint:
    "Each payment uses this until you enter the actual amount, which becomes the new estimate.",
  estimatedAmountLabel: "Estimated amount",
  fixedHint: "Every payment is this amount.",
  fixedLabel: "Same every time",
  ledgerLabel: "Ledger",
  ledgerPlaceholder: "Choose a Ledger",
  monthEndKept: ({ day }: { day: number }) =>
    `Due on the ${formatOrdinal(day)} or the last day of a shorter month.`,
  monthEndMoved: ({ day, from }: { day: number; from: number }) =>
    `Due on the ${formatOrdinal(day)} from now on instead of the ${formatOrdinal(from)}.`,
  nameLabel: "Name",
  namePlaceholder: "e.g. Car Insurance",
  needsLessNote: "Any money this Bill no longer needs goes back to the Ledger.",
  newDescription:
    "Each payment is written to the Ledger ahead of its due day. The Ledger sets money aside for it every month.",
  newTitle: "New Bill",
  nextDueBeforeToday: "The next payment can't be due before today.",
  nextDueDefault: ({ day }: { day: string }) => `${day} unless you pick a day.`,
  nextDueInvalid: "Enter a date.",
  nextDueLabel: "Next due",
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
  variesLabel: "Varies",
} as const;
