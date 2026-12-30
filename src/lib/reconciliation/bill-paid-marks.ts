import type { CalendarDay } from "@/lib/calendar-day";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { BillPaidMark } from "@/lib/firebase/schema/reconciliations";

/** Whether the user marked a payment paid, whenever that was. */
export function isMarkedPaid(mark: BillPaidMark | undefined): boolean {
  return mark === true || (mark !== undefined && "paidOn" in mark);
}

export interface MarkedBalances {
  accounts: readonly Pick<ReconciliationAccount, "id">[];
  /** The entry day of each account's balance, where it is known. */
  cashEnteredOn: Record<string, CalendarDay | undefined>;
}

/**
 * The account a mark was made against, while its balance hasn't been entered
 * since (#1384): that balance may still have the money, whoever pays the Bill
 * now. An account that is gone has none, as its balance is no longer in the
 * cash, and neither has a mark from before the account was kept (`true`).
 */
export function accountStillWith(
  mark: BillPaidMark | undefined,
  { accounts, cashEnteredOn }: MarkedBalances,
): string | undefined {
  if (mark === undefined || mark === true) return undefined;
  if (!accounts.some(({ id }) => id === mark.accountId)) return undefined;
  const enteredOn = cashEnteredOn[mark.accountId];
  const isSince =
    enteredOn !== undefined &&
    ("paidOn" in mark ? enteredOn >= mark.paidOn : enteredOn > mark.enteredOn);
  return isSince ? undefined : mark.accountId;
}

/**
 * The account whose balance must be entered before a paid payment's cash is
 * freed (#1384): the one it was marked paid against (`accountStillWith`). It
 * stays that account when Primary moves, or entering the new one's balance would
 * free the money while this one still shows it. When the Bill names another
 * payer by now (`namedPayerId`), which may be who really paid, that one's
 * balance must be from that day too.
 */
export function outdatedAccountOf(
  mark: BillPaidMark | undefined,
  {
    namedPayerId,
    ...balances
  }: MarkedBalances & { namedPayerId: string | undefined },
): string | undefined {
  if (mark === undefined || mark === true || !("paidOn" in mark)) {
    return undefined;
  }
  if (!balances.accounts.some(({ id }) => id === mark.accountId))
    return undefined;
  return (
    accountStillWith(mark, balances) ??
    (namedPayerId === undefined
      ? undefined
      : accountStillWith({ ...mark, accountId: namedPayerId }, balances))
  );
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
  /** The account that pays the Bill now. */
  accountId: string;
  /** The entry day of each account's balance, where it is known. */
  cashEnteredOn: Record<string, CalendarDay | undefined>;
  isPaid: boolean;
  /** What the entry day says without a mark. */
  isPaidByEntryDay: boolean;
  /** Where the payment's mark says the money may still be. */
  stillInAccountId: string | undefined;
  today: CalendarDay;
}

/**
 * The mark that checking or unchecking a payment's Paid box leaves, `undefined`
 * for none. Paid keeps the account and the day, so an older balance is known to
 * be from before it (#1384); with today's balance, a payment its date counts as
 * paid needs no mark. One marked not paid and then paid is held for an older
 * balance too, as that balance was said to have the money. Not paid is tied to
 * the balance the payment is still in, so it lapses once that balance is
 * entered on a later day (`standsAsNotPaid`). Either way a payment stays with
 * the balance its last mark left it in (`accountStillWith`).
 */
export function paidBoxMark({
  accountId: payerId,
  cashEnteredOn,
  isPaid,
  isPaidByEntryDay,
  stillInAccountId = payerId,
  today,
}: PaidBoxChange): BillPaidMark | undefined {
  const isStillElsewhere = stillInAccountId !== payerId;
  const payerEnteredOn = cashEnteredOn[payerId];
  if (isPaid) {
    const needsNoMark =
      isPaidByEntryDay &&
      !isStillElsewhere &&
      payerEnteredOn !== undefined &&
      payerEnteredOn >= today;
    return needsNoMark
      ? undefined
      : { accountId: stillInAccountId, paidOn: today };
  }
  const stillInEnteredOn = cashEnteredOn[stillInAccountId];
  if (isStillElsewhere && stillInEnteredOn !== undefined) {
    return { accountId: stillInAccountId, enteredOn: stillInEnteredOn };
  }
  return isPaidByEntryDay && payerEnteredOn !== undefined
    ? { accountId: payerId, enteredOn: payerEnteredOn }
    : undefined;
}
