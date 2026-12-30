import type { CalendarDay } from "@/lib/calendar-day";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import type { BillPaidMark } from "@/lib/firebase/schema/reconciliations";
import {
  highestTarget,
  tierAnchor,
  tierBillAccountId,
  tierSlots,
} from "@/lib/reconciliation/account-slots";
import type {
  LedgerBillPayment,
  NearbyBillPayment,
} from "@/lib/reconciliation/bill-payments";
import { cardExpenses } from "@/lib/reconciliation/card-expenses";
import { oldestEntryDay } from "@/lib/reconciliation/ledgers-in-month";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";
import {
  calculateTierTargets,
  type TierExpense,
} from "@/lib/reconciliation/tier-targets";

/** The account that keeps the cash for a payment, and whether it is paid. */
interface Placement {
  accountId: string;
  /**
   * It counts as paid (#1352): the balance entered is already without it, so
   * no cash is held for it. The user's correction, else `isPaidByEntryDay`.
   */
  isPaid: boolean;
  /**
   * It is dated before the day its account's balance was entered, so that
   * balance is taken to be without it.
   */
  isPaidByEntryDay: boolean;
}

/** A payment on the account that keeps the cash for it. */
export interface PlacedBillPayment extends LedgerBillPayment, Placement {}

/** A payment due just outside the month (#1360), on its account. */
export interface PlacedNearbyPayment extends NearbyBillPayment, Placement {}

export interface CountedBills {
  /**
   * The payments due just outside the month that it holds too (#1360), by date:
   * the next month's first days', and in a month opened before it starts, those
   * due since the oldest balance was entered. The Ledger figures count none of
   * them (`getMonthLedgerFigures`), whether or not they have posted.
   */
  nearby: PlacedNearbyPayment[];
  /** Every payment of the month, paid or not, each on one account, by date. */
  payments: PlacedBillPayment[];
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
  | "nearbyBillPayments"
  | "paidBillPayments"
>;

/**
 * The month's Bill payments (#1291, design section 4), so Everyday's target,
 * the page and the closed month all agree: every payment dated in the month, on
 * the Everyday account its Bill names, or else on the Primary account. Everyday
 * holds each in full (`heldPayments`) until it counts as paid (#1352): when it
 * is dated before the day its account's balance was entered, or when the user
 * says so. A payment marked paid stays paid. One marked not paid is held until
 * that account's balance is entered on a later day (`standsAsNotPaid`). One
 * dated on the entry day is held, since holding too much is safer than showing
 * cash that isn't spare. The month's Ledger figures already count them all as
 * paid (`isInMonthFigures`), so Long-term never holds the same money. The day
 * the month is viewed never changes the result.
 *
 * With no Primary chosen, which account is Primary depends on the targets,
 * and so on what is held. It is settled as `calculateAccountTargets` does:
 * the unassigned payments first sit on the account with the largest balance,
 * and then on the one that makes the highest target. Each payment names its
 * account, so the targets can't put it anywhere else. Paid payments count here
 * too: what is paid never moves Primary to another account, and Primary can be
 * settled before the entry day of the account it lands on. The payments due
 * just outside the month never count here.
 */
export function countedBills(inputs: CountedBillsInputs): CountedBills {
  const primaryId = billPrimaryId(inputs);
  const enteredOn = oldestEntryDay(inputs);
  return {
    nearby: placedOn(inputs, inputs.nearbyBillPayments ?? [], primaryId)
      .filter(
        ({ date, due }) =>
          due === "after" || (enteredOn !== undefined && date >= enteredOn),
      )
      .toSorted(byDate),
    payments: placedOn(inputs, inputs.billPayments, primaryId).toSorted(byDate),
    ...(primaryId !== undefined ? { primaryAccountId: primaryId } : {}),
  };
}

function byDate(a: LedgerBillPayment, b: LedgerBillPayment): number {
  return a.date.localeCompare(b.date) || a.name.localeCompare(b.name);
}

/** The day an account's balance was entered, if it has one and it is known. */
function entryDayOf(
  { accountBalances, cashEnteredOn = {} }: CountedBillsInputs,
  accountId: string,
): CalendarDay | undefined {
  return accountBalances[accountId] === undefined
    ? undefined
    : cashEnteredOn[accountId];
}

/** The payments Everyday still holds cash for: those that don't count as paid. */
export function heldPayments({
  payments,
}: Pick<CountedBills, "payments">): PlacedBillPayment[] {
  return payments.filter(({ isPaid }) => !isPaid);
}

/**
 * Whether a payment is still marked not paid: until the balance the mark was
 * made against is entered on a later day. If the Bill's payer or Primary has
 * changed since, the balance of the account that now pays it must be later
 * too, or a balance the user never looked at again could count the payment as
 * paid. Until then it is held, the safe side. A deleted account's day never
 * moves on, so its payment is held until the user checks its box. (#1335 would
 * keep a posted payment on the account that paid it.)
 */
function standsAsNotPaid(
  mark: BillPaidMark | undefined,
  accountId: string,
  cashEnteredOn: Record<string, CalendarDay | undefined>,
): boolean {
  if (mark === undefined || mark === true) return false;
  return [accountId, mark.accountId].some((id) => {
    const enteredOn = cashEnteredOn[id];
    return enteredOn === undefined || enteredOn <= mark.enteredOn;
  });
}

/** Each payment on its account, the unassigned ones on `primaryId`. */
function placedOn<Payment extends LedgerBillPayment>(
  inputs: CountedBillsInputs,
  payments: readonly Payment[],
  primaryId: string | undefined,
): (Payment & Placement)[] {
  const {
    accountBalances,
    accounts,
    cashEnteredOn = {},
    paidBillPayments = {},
  } = inputs;
  return payments.flatMap((payment) => {
    const accountId =
      tierBillAccountId(
        payment,
        ReconciliationAccountTier.ShortTerm,
        accounts,
        accountBalances,
        primaryId,
      ) ?? primaryId;
    if (accountId === undefined) return [];
    const enteredOn = entryDayOf(inputs, accountId);
    const mark = paidBillPayments[payment.id];
    const isPaidByEntryDay =
      enteredOn !== undefined && payment.date < enteredOn;
    return [
      {
        ...payment,
        accountId,
        isPaid:
          mark === true ||
          (isPaidByEntryDay &&
            !standsAsNotPaid(mark, accountId, cashEnteredOn)),
        isPaidByEntryDay,
      },
    ];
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

  const expenses = [
    ...placedOn(inputs, inputs.billPayments, first?.id).map(billExpense),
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
