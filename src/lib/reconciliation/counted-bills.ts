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
import {
  accountStillWith,
  isMarkedPaid,
  outdatedAccountOf,
  standsAsNotPaid,
} from "@/lib/reconciliation/bill-paid-marks";
import type {
  LedgerBillPayment,
  NearbyBillPayment,
} from "@/lib/reconciliation/bill-payments";
import { cardExpenses } from "@/lib/reconciliation/card-expenses";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";
import {
  calculateTierTargets,
  type TierExpense,
} from "@/lib/reconciliation/tier-targets";

/** The account that keeps the cash for a payment, and whether it is paid. */
interface Placement {
  accountId: string;
  /**
   * The Everyday account that holds its cash, when that isn't its payer: the
   * `outdatedAccountId`, or a transfer could move money that has left (#1384).
   */
  heldOnAccountId?: string;
  /**
   * It counts as paid (#1352): the user's correction, else
   * `isPaidByEntryDay`. No cash is held for it unless there is an
   * `outdatedAccountId`.
   */
  isPaid: boolean;
  /**
   * It is dated before the day its account's balance was entered, so that
   * balance is taken to be without it.
   */
  isPaidByEntryDay: boolean;
  /**
   * The account whose balance is from before the user marked the payment paid
   * (#1384) and may still have the money in it, so its cash stays held.
   */
  outdatedAccountId?: string;
  /** Where the user's mark says the money may still be (`accountStillWith`). */
  stillInAccountId?: string;
}

/** A payment on the account that keeps the cash for it. */
export interface PlacedBillPayment extends LedgerBillPayment, Placement {}

/** A payment due just outside the month (#1360), on its account. */
export interface PlacedNearbyPayment extends NearbyBillPayment, Placement {}

export interface CountedBills {
  /**
   * The payments due just outside the month that it holds too (#1360), by date:
   * the next month's first days', and in a month opened before it starts, those
   * the balances still hold. The Ledger figures count only what is in
   * `earlyBills` of them, whether or not they have posted.
   */
  nearby: PlacedNearbyPayment[];
  /** Every payment of the month, paid or not, each on one account, by date. */
  payments: PlacedBillPayment[];
  /** The account that pays the Bills that name none. */
  primaryAccountId?: string;
}

/** `earlyBills` can't be left out: without it, the early Bills held go missing. */
export type CountedBillsInputs = {
  earlyBills: ReconciliationInputs["earlyBills"];
} & Pick<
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
 * says so. A payment marked paid stays paid, but its cash is held until the
 * balance it was marked against is entered on that day or later (#1384). One
 * marked not paid is held until that account's balance is entered on a later
 * day (`standsAsNotPaid`). One dated on the entry day is held, since holding
 * too much is safer than showing cash that isn't spare. The month's Ledger
 * figures already count them all as paid (`isInMonthFigures`), so Long-term
 * never holds the same money. The day the month is viewed never changes the
 * result.
 *
 * With no Primary chosen, which account is Primary depends on the targets,
 * and so on what is held. It is settled as `calculateAccountTargets` does:
 * the unassigned payments first sit on the account with the largest balance,
 * and then on the one that makes the highest target. Each payment names its
 * account, so the targets can't put it anywhere else. Paid payments count here
 * too, each on its payer: what is paid, or held on the account it left (#1384),
 * never moves Primary to another account, and Primary can be settled before the
 * entry day of the account it lands on. The payments due just outside the month
 * never count here.
 */
export function countedBills(inputs: CountedBillsInputs): CountedBills {
  const primaryId = billPrimaryId(inputs);
  // The Ledger figures say which are held, since they count those by it.
  const { earlyBills = {} } = inputs;
  return {
    nearby: placedOn(inputs, inputs.nearbyBillPayments, primaryId)
      .filter(({ due, id }) => due === "after" || id in earlyBills)
      .toSorted(byDate),
    payments: placedOn(inputs, inputs.billPayments, primaryId).toSorted(byDate),
    ...(primaryId !== undefined ? { primaryAccountId: primaryId } : {}),
  };
}

function byDate(a: LedgerBillPayment, b: LedgerBillPayment): number {
  return a.date.localeCompare(b.date) || a.name.localeCompare(b.name);
}

/**
 * Whether Everyday still holds cash for a payment: it doesn't count as paid, or
 * it was paid since its account's balance was entered (#1384).
 */
export function isHeld({
  isPaid,
  outdatedAccountId,
}: Pick<Placement, "isPaid" | "outdatedAccountId">): boolean {
  return !isPaid || outdatedAccountId !== undefined;
}

/** The payments Everyday still holds cash for (`isHeld`). */
export function heldPayments({
  payments,
}: Pick<CountedBills, "payments">): PlacedBillPayment[] {
  return payments.filter(isHeld);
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
    const enteredOn =
      accountBalances[accountId] === undefined
        ? undefined
        : cashEnteredOn[accountId];
    const mark = paidBillPayments[payment.id];
    const stillInAccountId = accountStillWith(mark, {
      accounts,
      cashEnteredOn,
    });
    const outdatedAccountId = outdatedAccountOf(mark, {
      accounts,
      cashEnteredOn,
      namedPayerId:
        accountId === payment.payingAccountId ? accountId : undefined,
    });
    const isHeldElsewhere =
      outdatedAccountId !== accountId &&
      accounts.some(
        ({ id, tier }) =>
          id === outdatedAccountId &&
          tier === ReconciliationAccountTier.ShortTerm,
      );
    const isPaidByEntryDay =
      enteredOn !== undefined && payment.date < enteredOn;
    return [
      {
        ...payment,
        accountId,
        isPaid:
          isMarkedPaid(mark) ||
          (isPaidByEntryDay &&
            !standsAsNotPaid(mark, accountId, cashEnteredOn)),
        isPaidByEntryDay,
        ...(isHeldElsewhere ? { heldOnAccountId: outdatedAccountId } : {}),
        ...(outdatedAccountId !== undefined ? { outdatedAccountId } : {}),
        ...(stillInAccountId !== undefined ? { stillInAccountId } : {}),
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
    ...placedOn(inputs, inputs.billPayments, first?.id).map((payment) =>
      expenseOn(payment, payment.accountId),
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

/** The account a held payment's cash is kept on. */
export function holdingAccountId({
  accountId,
  heldOnAccountId = accountId,
}: PlacedBillPayment): string {
  return heldOnAccountId;
}

/** A held payment as the tier targets take it, on the account that holds it. */
export function billExpense(payment: PlacedBillPayment): TierExpense {
  return expenseOn(payment, holdingAccountId(payment));
}

function expenseOn(
  { amount, id, name }: PlacedBillPayment,
  payingAccountId: string,
): TierExpense {
  return { amount, id, name, payingAccountId };
}
