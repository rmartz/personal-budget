import type { BillPaidFrom } from "@/lib/bills/bill-entry";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

/**
 * What a Bill or card can name an account for: `paying` (an Everyday
 * account that pays a bill, `payingAccountId`) or `reserve` (a Savings account
 * that holds a card's pending charges, `reserveAccountId`).
 */
export type AccountRole = "paying" | "reserve";

const ALL_ROLES: readonly AccountRole[] = ["paying", "reserve"];

function rolesOf(tier: ReconciliationAccountTier): AccountRole[] {
  switch (tier) {
    case ReconciliationAccountTier.LongTerm:
      return [];
    case ReconciliationAccountTier.Reserve:
      return ["reserve"];
    case ReconciliationAccountTier.ShortTerm:
      return ["paying"];
  }
}

/**
 * The roles an account gives up moving from `from` to `to`, so whatever names
 * it for them is cleared. An unreadable old tier (`undefined`) gives up every
 * role the new tier doesn't fill.
 */
export function rolesLeaving(
  from: ReconciliationAccountTier | undefined,
  to: ReconciliationAccountTier,
): AccountRole[] {
  const kept = rolesOf(to);
  const held = from === undefined ? ALL_ROLES : rolesOf(from);
  return held.filter((role) => !kept.includes(role));
}

/** Deleting an account gives up every role. */
export const ROLES_ON_DELETE: readonly AccountRole[] = ALL_ROLES;

/** The names of the Bills and cards that name an account. */
export interface AccountReferences {
  /** Bills it pays. */
  bills: string[];
  /** Cards it pays. */
  cards: string[];
  /** Cards whose pending charges it holds. */
  reserveCards: string[];
}

/** The Bills and cards that name the account for one of `roles`. */
export function accountReferences(
  accountId: string,
  roles: readonly AccountRole[],
  bills: Pick<BillPaidFrom, "id" | "name" | "payingAccountId">[],
  cards: Pick<
    CreditCard,
    "id" | "name" | "payingAccountId" | "reserveAccountId"
  >[],
): AccountReferences {
  const paying = roles.includes("paying");
  const reserve = roles.includes("reserve");
  return {
    bills: paying
      ? bills
          .filter((bill) => bill.payingAccountId === accountId)
          .map(({ name }) => name)
      : [],
    cards: paying
      ? cards
          .filter((card) => card.payingAccountId === accountId)
          .map(({ name }) => name)
      : [],
    reserveCards: reserve
      ? cards
          .filter((card) => card.reserveAccountId === accountId)
          .map(({ name }) => name)
      : [],
  };
}
