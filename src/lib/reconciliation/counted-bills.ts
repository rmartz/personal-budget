import type { CalendarDay } from "@/lib/dates";
import type { UncountedReason } from "@/lib/firebase/schema/closed-months";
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
import {
  type BillWindow,
  billWindow,
  isInBillWindow,
} from "@/lib/reconciliation/bill-window";
import { cardExpenses } from "@/lib/reconciliation/card-expenses";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";
import {
  calculateTierTargets,
  type TierExpense,
} from "@/lib/reconciliation/tier-targets";

/** A payment Reconcile counts, on the account that keeps the cash for it. */
export interface CountedBillPayment extends LedgerBillPayment {
  accountId: string;
}

/** A payment on the account that pays it, counted or not. */
export interface PlacedBillPayment extends CountedBillPayment {
  /** Why it isn't counted; absent when it is. */
  uncounted?: UncountedReason;
}

export interface CountedBills {
  /** Each counted payment once, by date. */
  payments: CountedBillPayment[];
  /** Those and the ones not counted, by date. */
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
  | "cashEnteredOn"
  | "chosenPrimaryAccountId"
>;

/**
 * The Bill payments a month counts (#1291, design section 4): the one place
 * that decides it, so Everyday's target, Long-term's minimum, the page's rows
 * and a closed month's all hold exactly the same payments. A payment sits on
 * the Everyday account its Bill names, or else on the Primary account, and
 * counts when its date is in that account's own window (`billWindow`), which
 * starts the day its balance was entered. An account with no balance entered
 * has no window, so nothing on it counts yet.
 *
 * With no Primary chosen, which account is Primary depends on the targets,
 * and so on what is counted. It is settled as `calculateAccountTargets` does:
 * the unassigned payments first count through the window of the largest
 * balance, and then through the window of the account that makes the highest
 * target. Each counted payment names its account, so the targets can't put it
 * anywhere else.
 */
export function countedBills(inputs: CountedBillsInputs): CountedBills {
  const { accounts, cashEnteredOn } = inputs;
  const windows = new Map(
    accounts.flatMap(({ id }): [string, BillWindow][] => {
      const day = cashEnteredOn[id];
      return day === undefined ? [] : [[id, billWindow(day)]];
    }),
  );
  const primaryId = billPrimaryId(inputs, windows);
  const all = placedOn(inputs, primaryId).toSorted(
    (a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name),
  );
  return {
    payments: inWindow(all, windows),
    placed: all.map((payment) => {
      const uncounted = uncountedReason(
        windows.get(payment.accountId),
        payment.date,
      );
      return uncounted === undefined ? payment : { ...payment, uncounted };
    }),
    ...(primaryId !== undefined ? { primaryAccountId: primaryId } : {}),
  };
}

/** Why the window of the account that pays it leaves out a payment. */
function uncountedReason(
  window: BillWindow | undefined,
  date: CalendarDay,
): UncountedReason | undefined {
  if (window === undefined || date > window.to) return "notCovered";
  return date < window.from ? "inBalance" : undefined;
}

/** Each payment on its account, the unassigned ones on `primaryId`. */
function placedOn(
  { accountBalances, accounts, billPayments }: CountedBillsInputs,
  primaryId: string | undefined,
): CountedBillPayment[] {
  return billPayments.flatMap((payment) => {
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

function inWindow(
  payments: readonly CountedBillPayment[],
  windows: ReadonlyMap<string, BillWindow>,
): CountedBillPayment[] {
  return payments.filter(({ accountId, date }) => {
    const window = windows.get(accountId);
    return window !== undefined && isInBillWindow(window, date);
  });
}

/** The account that carries the payments whose Bill names no account. */
function billPrimaryId(
  inputs: CountedBillsInputs,
  windows: ReadonlyMap<string, BillWindow>,
): string | undefined {
  const { accountBalances, accounts, chosenPrimaryAccountId } = inputs;
  const everyday = accounts.filter(
    (a) => a.tier === ReconciliationAccountTier.ShortTerm,
  );
  // With no Everyday account, one account's window still has to decide.
  const candidates: ReconciliationAccount[] =
    everyday.length > 0 ? everyday : accounts;
  const chosen = candidates.find(({ id }) => id === chosenPrimaryAccountId);
  const first = chosen ?? tierAnchor(candidates, accountBalances);
  if (chosen !== undefined || everyday.length === 0) return first?.id;

  const expenses = [
    ...inWindow(placedOn(inputs, first?.id), windows).map(billExpense),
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

/** A counted payment as the tier targets take it, on its own account. */
export function billExpense({
  accountId,
  amount,
  id,
  name,
}: CountedBillPayment): TierExpense {
  return { amount, id, name, payingAccountId: accountId };
}

/**
 * The counted payments that haven't posted, summed by Ledger id: Everyday
 * holds the cash for them, but it is still in their Ledgers' cash too.
 */
export function unpostedByLedger(
  payments: readonly CountedBillPayment[],
): Map<string, number> {
  const byLedger = new Map<string, number>();
  for (const { amount, isPosted, ledgerId } of payments) {
    if (isPosted) continue;
    byLedger.set(ledgerId, (byLedger.get(ledgerId) ?? 0) + amount);
  }
  return byLedger;
}
