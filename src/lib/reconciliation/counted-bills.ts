import { calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import {
  highestTarget,
  tierAnchor,
  tierBillAccountId,
  tierSlots,
} from "@/lib/reconciliation/account-slots";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import { cardExpenses } from "@/lib/reconciliation/card-expenses";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";
import {
  calculateTierTargets,
  type TierExpense,
} from "@/lib/reconciliation/tier-targets";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** A payment on the account that keeps the cash for it. */
export interface PlacedBillPayment extends LedgerBillPayment {
  accountId: string;
}

/** What an account holds for Bills: all it pays in one of the two months. */
export interface AccountBillHold {
  accountId: string;
  amount: number;
  /** `YYYY-MM`: the reconciled month, or the month after it. */
  month: string;
}

export interface CountedBills {
  /** What each account that pays a Bill in either month holds. */
  holds: AccountBillHold[];
  /** Each payment held, once, by date: those of its account's held month. */
  payments: PlacedBillPayment[];
  /** Every payment of the month and the next, held or not, by date. */
  placed: PlacedBillPayment[];
  /** The account that pays the Bills that name none. */
  primaryAccountId?: string;
}

export type CountedBillsInputs = Pick<
  ReconciliationInputs,
  | "accountBalances"
  | "accounts"
  | "billPayments"
  | "cardBalances"
  | "cards"
  | "chosenPrimaryAccountId"
  | "month"
>;

/**
 * The Bill payments a month holds cash for (#1291, design section 4): the one
 * place that decides it, so Everyday's target, Long-term's minimum, the page
 * and the closed month all agree. A payment sits on the Everyday account its
 * Bill names, or else on the Primary account. Each account holds the larger
 * of what it pays in the reconciled month and in the month after, by calendar
 * month, and the reconciled month's on a tie. So neither the day a balance
 * was entered nor today changes what is held.
 *
 * With no Primary chosen, which account is Primary depends on the targets,
 * and so on what is held. It is settled as `calculateAccountTargets` does:
 * the unassigned payments first sit on the account with the largest balance,
 * and then on the one that makes the highest target. Each held payment names
 * its account, so the targets can't put it anywhere else.
 */
export function countedBills(inputs: CountedBillsInputs): CountedBills {
  const { month } = inputs;
  const primaryId = billPrimaryId(inputs);
  const placed = placedOn(inputs, primaryId).toSorted(
    (a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name),
  );
  const holds = accountHolds(placed, month);
  return {
    holds,
    payments: heldPayments(placed, holds),
    placed,
    ...(primaryId !== undefined ? { primaryAccountId: primaryId } : {}),
  };
}

/** The larger month of each account, in the order of its first payment. */
function accountHolds(
  placed: readonly PlacedBillPayment[],
  month: string,
): AccountBillHold[] {
  const next = shiftIsoMonth(month, 1);
  return [...Map.groupBy(placed, ({ accountId }) => accountId)].map(
    ([accountId, own]) => {
      const cents = totalCents(own, month);
      const nextCents = totalCents(own, next);
      return nextCents > cents
        ? { accountId, amount: nextCents / 100, month: next }
        : { accountId, amount: cents / 100, month };
    },
  );
}

/** What the payments dated in `month` add up to, in whole cents. */
function totalCents(
  payments: readonly PlacedBillPayment[],
  month: string,
): number {
  return payments
    .filter(({ date }) => calendarDayMonth(date) === month)
    .reduce((sum, { amount }) => sum + dollarsToWholeCents(amount), 0);
}

function heldPayments(
  placed: readonly PlacedBillPayment[],
  holds: readonly AccountBillHold[],
): PlacedBillPayment[] {
  return placed.filter(({ accountId, date }) =>
    holds.some(
      (hold) =>
        hold.accountId === accountId && hold.month === calendarDayMonth(date),
    ),
  );
}

/**
 * Each payment of the month and the next on its account, the unassigned ones
 * on `primaryId`.
 */
function placedOn(
  { accountBalances, accounts, billPayments, month }: CountedBillsInputs,
  primaryId: string | undefined,
): PlacedBillPayment[] {
  const months = [month, shiftIsoMonth(month, 1)];
  return billPayments.flatMap((payment) => {
    if (!months.includes(calendarDayMonth(payment.date))) return [];
    const accountId =
      tierBillAccountId(
        payment,
        ReconciliationAccountTier.ShortTerm,
        accounts,
        accountBalances,
        primaryId,
      ) ?? primaryId;
    return accountId === undefined ? [] : [{ ...payment, accountId }];
  });
}

/** The account that carries the payments whose Bill names no account. */
function billPrimaryId(inputs: CountedBillsInputs): string | undefined {
  const { accountBalances, accounts, chosenPrimaryAccountId } = inputs;
  const everyday = accounts.filter(
    (a) => a.tier === ReconciliationAccountTier.ShortTerm,
  );
  // With no Everyday account, one account still has to hold them.
  const candidates: ReconciliationAccount[] =
    everyday.length > 0 ? everyday : accounts;
  const chosen = candidates.find(({ id }) => id === chosenPrimaryAccountId);
  const first = chosen ?? tierAnchor(candidates, accountBalances);
  if (chosen !== undefined || everyday.length === 0) return first?.id;

  const placed = placedOn(inputs, first?.id);
  const expenses = [
    ...heldPayments(placed, accountHolds(placed, inputs.month)).map(
      billExpense,
    ),
    ...cardExpenses(inputs.cards, inputs.cardBalances),
  ];
  const { slots } = tierSlots({
    accountBalances,
    accounts: everyday,
    expenses,
    tierTargets: calculateTierTargets({
      accounts: everyday,
      expenses,
      longTermMinimum: 0,
      totalCash: 0,
    }),
  });
  return highestTarget(slots)?.accountId;
}

/** A held payment as the tier targets take it, on its own account. */
export function billExpense({
  accountId,
  amount,
  id,
  name,
}: PlacedBillPayment): TierExpense {
  return { amount, id, name, payingAccountId: accountId };
}

/**
 * The held payments, posted or not, summed by Ledger id: Everyday holds the
 * cash for them, so their Ledgers' part of Long-term doesn't.
 */
export function heldByLedger(
  payments: readonly PlacedBillPayment[],
): Map<string, number> {
  const byLedger = new Map<string, number>();
  for (const { amount, ledgerId } of payments) {
    byLedger.set(ledgerId, (byLedger.get(ledgerId) ?? 0) + amount);
  }
  return byLedger;
}
