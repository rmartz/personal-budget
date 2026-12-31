import type { BillEntry, BillHistory } from "@/lib/bills/bill-entry";
import { billRowFacts } from "@/lib/bills/bill-row";
import { isPaymentOf } from "@/lib/bills/payment-of";
import type { CalendarDay } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { isGoalOpen, splitBudgets } from "@/lib/firebase/schema/savings-goals";
import { withGoalFunding } from "@/lib/funded-savings-goals";
import { listLedgerRecords } from "@/server/data/ledgers";
import { listAllSavingsGoals } from "@/server/data/savings-goals";
import { listAllTransactions } from "@/server/data/transactions";

/**
 * Server-side reads of the Bills of every Ledger (#1291), over the Firebase
 * Admin SDK. The HTTP endpoints (the Bills page) and the MCP tools both answer
 * with these. Scoped to a `uid` derived from a verified identity.
 */

async function readBills(
  uid: string,
  postedThrough: CalendarDay,
): Promise<{ entries: BillEntry[]; transactions: BudgetLedgerTransaction[] }> {
  const [goals, ledgers, transactions] = await Promise.all([
    listAllSavingsGoals(uid),
    listLedgerRecords(uid),
    listAllTransactions(uid),
  ]);
  const withBills = new Set(
    goals
      .filter((goal) => goal.bill !== undefined && isGoalOpen(goal))
      .map(({ ledgerId }) => ledgerId),
  );
  const entries = ledgers
    .filter(({ id }) => withBills.has(id))
    .flatMap((ledger) => {
      const own = transactions.filter(({ ledgerId }) => ledgerId === ledger.id);
      return splitBudgets(
        withGoalFunding(
          goals.filter(({ ledgerId }) => ledgerId === ledger.id),
          own,
          postedThrough,
        ),
      )
        .budgets.filter((bill) => bill.bill !== undefined && isGoalOpen(bill))
        .map((bill) => ({
          bill,
          facts: billRowFacts(bill, ledger, own, postedThrough),
          ledgerName: ledger.name,
        }))
        .sort(
          (a, b) =>
            a.facts.nextPayment.dueOn.localeCompare(
              b.facts.nextPayment.dueOn,
            ) || a.bill.name.localeCompare(b.bill.name),
        );
    });
  return { entries, transactions };
}

/**
 * Every Ledger's open Bills, Ledger by Ledger in their own order, the next
 * due first, with their funding from the transactions posted by
 * `postedThrough`.
 */
export async function listBills(
  uid: string,
  postedThrough: CalendarDay,
): Promise<BillEntry[]> {
  return (await readBills(uid, postedThrough)).entries;
}

/**
 * One Bill with every payment its Ledger has of it, written ahead or posted,
 * latest first; `undefined` if there is no such open Bill. Each payment is
 * there once, on its own date, whatever months counted it on Reconcile.
 */
export async function getBillHistory(
  uid: string,
  id: string,
  postedThrough: CalendarDay,
): Promise<BillHistory | undefined> {
  const { entries, transactions } = await readBills(uid, postedThrough);
  const entry = entries.find(({ bill }) => bill.id === id);
  return (
    entry && {
      ...entry,
      payments: transactions
        .filter(
          (tx) => tx.ledgerId === entry.bill.ledgerId && isPaymentOf(tx, id),
        )
        .map(({ amount, date, estimated, id: paymentId }) => ({
          amount,
          date,
          estimated: estimated === true,
          id: paymentId,
          isPosted: date <= postedThrough,
        }))
        .sort((a, b) => b.date.localeCompare(a.date)),
    }
  );
}
