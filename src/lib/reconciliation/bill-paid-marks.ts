import type { CalendarDay } from "@/lib/calendar-day";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { BillPaidMark } from "@/lib/firebase/schema/reconciliations";

/** Whether the user marked a payment paid, whenever that was. */
export function isMarkedPaid(mark: BillPaidMark | undefined): boolean {
  return mark === true || (mark !== undefined && "paidOn" in mark);
}

/**
 * The account whose balance may still have a paid payment's money in it
 * (#1384): the one the payment was marked paid against, until its balance is
 * entered on that day or later. It stays that account when another one pays
 * the Bill by now, or entering that one's balance would free the money while
 * this one still shows it. An account that is gone holds nothing, as its
 * balance is no longer in the cash, and neither does a payment marked before
 * the day was kept (`true`).
 */
export function outdatedAccountOf(
  mark: BillPaidMark | undefined,
  accounts: readonly Pick<ReconciliationAccount, "id">[],
  cashEnteredOn: Record<string, CalendarDay | undefined>,
): string | undefined {
  if (mark === undefined || mark === true || !("paidOn" in mark)) {
    return undefined;
  }
  const { accountId, paidOn } = mark;
  const enteredOn = cashEnteredOn[accountId];
  const isOutdated =
    accounts.some(({ id }) => id === accountId) &&
    (enteredOn === undefined || enteredOn < paidOn);
  return isOutdated ? accountId : undefined;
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
export function standsAsNotPaid(
  mark: BillPaidMark | undefined,
  accountId: string,
  cashEnteredOn: Record<string, CalendarDay | undefined>,
): boolean {
  if (mark === undefined || mark === true || "paidOn" in mark) return false;
  return [accountId, mark.accountId].some((id) => {
    const enteredOn = cashEnteredOn[id];
    return enteredOn === undefined || enteredOn <= mark.enteredOn;
  });
}

export interface PaidBoxChange {
  accountId: string;
  /** The entry day of that account's balance, where it is known. */
  enteredOn: CalendarDay | undefined;
  isPaid: boolean;
  /** What the entry day says without a mark. */
  isPaidByEntryDay: boolean;
  today: CalendarDay;
}

/**
 * The mark that checking or unchecking a payment's Paid box leaves, `undefined`
 * for none. Paid keeps the account and the day, so an older balance is known to
 * be from before it (#1384); with today's balance, a payment its date counts as
 * paid needs no mark. One marked not paid and then paid is held for an older
 * balance too, as that balance was said to have the money. Not paid is tied to
 * the balance the payment is still in, so it lapses once that balance is
 * entered on a later day (`standsAsNotPaid`).
 */
export function paidBoxMark({
  accountId,
  enteredOn,
  isPaid,
  isPaidByEntryDay,
  today,
}: PaidBoxChange): BillPaidMark | undefined {
  if (isPaid) {
    const isBalanceCurrent = enteredOn !== undefined && enteredOn >= today;
    return isPaidByEntryDay && isBalanceCurrent
      ? undefined
      : { accountId, paidOn: today };
  }
  return isPaidByEntryDay && enteredOn !== undefined
    ? { accountId, enteredOn }
    : undefined;
}
