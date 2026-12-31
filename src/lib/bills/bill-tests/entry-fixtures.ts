import type { BillEntry, BillHistory } from "@/lib/bills/bill-entry";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

interface BillEntryParts {
  bill?: Partial<FundedBudget>;
  facts?: Partial<BillRowFacts>;
  ledgerName?: string;
}

/** Car Insurance on the Home Ledger: $600 every 6 months, $400 set aside. */
export function makeBillEntry({
  bill,
  facts,
  ledgerName = "Home",
}: BillEntryParts = {}): BillEntry {
  return {
    bill: {
      bill: { isFixed: true, nextDueOn: "2027-03-03" },
      cadence: { anchorOn: "2027-03-03", every: 6, unit: "month" },
      closedPeriods: [],
      createdAt: "2027-01-01",
      fundedAmount: 400,
      id: "insurance",
      ledgerId: "home",
      name: "Car Insurance",
      owedAmount: 0,
      periodAmount: 600,
      priority: 1,
      purchases: [],
      refills: true,
      ...bill,
    },
    facts: {
      collectingAmount: 100,
      editedUpcomingCount: 0,
      heldAmount: 400,
      heldBeforeAmount: 400,
      nextPayment: { amount: 600, dueOn: "2027-03-03", estimated: false },
      overdraws: false,
      paidThisMonthAmount: 0,
      projectedFromAmount: 400,
      ...facts,
    },
    ledgerName,
  };
}

/** `makeBillEntry` with a payment to come, an estimate, and one posted. */
export function makeBillHistory(parts: BillEntryParts = {}): BillHistory {
  return {
    ...makeBillEntry(parts),
    payments: [
      {
        amount: 600,
        date: "2027-03-03",
        estimated: true,
        id: "insurance_2027-03-03",
        isPosted: false,
      },
      {
        amount: 585.5,
        date: "2026-09-03",
        estimated: false,
        id: "insurance_2026-09-03",
        isPosted: true,
      },
    ],
  };
}
