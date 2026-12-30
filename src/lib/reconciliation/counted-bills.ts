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

/** A payment on the account that keeps the cash for it. */
export interface PlacedBillPayment extends LedgerBillPayment {
  accountId: string;
  /**
   * The user marked it paid (#1352): the balance entered is already without
   * it, so no cash is held for it.
   */
  isPaid: boolean;
}

export interface CountedBills {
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
  | "chosenPrimaryAccountId"
  | "paidBillPayments"
>;

/**
 * The month's Bill payments (#1291, design section 4), so Everyday's target,
 * the page and the closed month all agree: every payment dated in the month,
 * on the Everyday account its Bill names, or else on the Primary account.
 * Everyday holds each in full (`heldPayments`) until the user marks it paid
 * (#1352). The month's Ledger figures already count them all as paid
 * (`isInMonthFigures`), marked or not, so Long-term never holds the same
 * money, and neither the day a balance was entered nor today changes the
 * result.
 *
 * With no Primary chosen, which account is Primary depends on the targets,
 * and so on what is held. It is settled as `calculateAccountTargets` does:
 * the unassigned payments first sit on the account with the largest balance,
 * and then on the one that makes the highest target. Each payment names its
 * account, so the targets can't put it anywhere else. Payments marked paid
 * count here too, so marking one never moves Primary to another account.
 */
export function countedBills(inputs: CountedBillsInputs): CountedBills {
  const primaryId = billPrimaryId(inputs);
  return {
    payments: placedOn(inputs, primaryId).toSorted(
      (a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name),
    ),
    ...(primaryId !== undefined ? { primaryAccountId: primaryId } : {}),
  };
}

/** The payments Everyday still holds cash for: those not marked paid. */
export function heldPayments({
  payments,
}: Pick<CountedBills, "payments">): PlacedBillPayment[] {
  return payments.filter(({ isPaid }) => !isPaid);
}

/** Each payment on its account, the unassigned ones on `primaryId`. */
function placedOn(
  {
    accountBalances,
    accounts,
    billPayments,
    paidBillPayments = {},
  }: CountedBillsInputs,
  primaryId: string | undefined,
): PlacedBillPayment[] {
  return billPayments.flatMap((payment) => {
    const accountId =
      tierBillAccountId(
        payment,
        ReconciliationAccountTier.ShortTerm,
        accounts,
        accountBalances,
        primaryId,
      ) ?? primaryId;
    return accountId === undefined
      ? []
      : [
          {
            ...payment,
            accountId,
            isPaid: paidBillPayments[payment.id] === true,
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
    ...placedOn(inputs, first?.id).map(billExpense),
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
