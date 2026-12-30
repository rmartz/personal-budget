import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import type {
  TierExpense,
  TierTargets,
} from "@/lib/reconciliation/tier-targets";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

export const TIER_KEYS = {
  [ReconciliationAccountTier.LongTerm]: "longTerm",
  [ReconciliationAccountTier.Reserve]: "reserve",
  [ReconciliationAccountTier.ShortTerm]: "shortTerm",
} as const satisfies Record<ReconciliationAccountTier, keyof TierTargets>;

/** A tier's part of one account's full target, in whole cents. */
export interface Slot {
  accountId: string;
  cents: number;
  /** The part of `pays` due before the month (`TierExpense.early`). */
  early: number;
  float: number;
  holds: number;
  name: string;
  pays: number;
  /** The part of `cents` that is the tier's remainder, on its anchor. */
  rest: number;
  tier: ReconciliationAccountTier;
}

/** A tier's target when the tier has no accounts, in whole cents. */
export interface OrphanTarget {
  cents: number;
  tier: ReconciliationAccountTier;
}

export const byName = (
  a: Pick<ReconciliationAccount, "id" | "name">,
  b: Pick<ReconciliationAccount, "id" | "name">,
) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

/**
 * The tier's account with the largest entered balance, ties broken by name:
 * it carries the tier's unassigned bills and, for Long-term, the remainder.
 */
export function tierAnchor(
  accounts: ReconciliationAccount[],
  balances: Record<string, number | undefined>,
): ReconciliationAccount | undefined {
  return accounts.toSorted(
    (a, b) => (balances[b.id] ?? 0) - (balances[a.id] ?? 0) || byName(a, b),
  )[0];
}

/**
 * The slot with the highest target, ties broken by name: which account an
 * inferred Primary is (`calculateAccountTargets`, `countedBills`).
 */
export function highestTarget(slots: readonly Slot[]): Slot | undefined {
  return slots.toSorted(
    (a, b) =>
      b.cents - a.cents ||
      byName(
        { id: a.accountId, name: a.name },
        { id: b.accountId, name: b.name },
      ),
  )[0];
}

/** The fields that name the account an expense is paid from or held in. */
type BillAccounts = Pick<
  TierExpense,
  "inReserve" | "payingAccountId" | "reserveAccountId"
>;

/**
 * The account an expense names for its tier: the paying account for a bill,
 * the reserve account for pending card charges. One that is missing or in
 * another tier counts as unassigned.
 */
function assignedAccountId(
  expense: BillAccounts,
  tierAccounts: ReconciliationAccount[],
): string | undefined {
  const id =
    expense.inReserve === true
      ? expense.reserveAccountId
      : expense.payingAccountId;
  return tierAccounts.some((a) => a.id === id) ? id : undefined;
}

/**
 * The account that carries a tier's unassigned bills and remainder: in
 * Everyday the Primary account given (#1212), chosen or inferred;
 * otherwise, or with none given yet, `tierAnchor`.
 */
function tierBillAnchor(
  tier: ReconciliationAccountTier,
  tierAccounts: ReconciliationAccount[],
  accountBalances: Record<string, number | undefined>,
  chosenPrimaryAccountId: string | undefined,
): ReconciliationAccount | undefined {
  const chosen =
    tier === ReconciliationAccountTier.ShortTerm
      ? tierAccounts.find((a) => a.id === chosenPrimaryAccountId)
      : undefined;
  return chosen ?? tierAnchor(tierAccounts, accountBalances);
}

/**
 * The account in a tier that carries a bill, the one place this is decided
 * (#1211): the account it names, or the tier's anchor (`tierBillAnchor`)
 * when it names none of the tier's accounts. Undefined when the tier has no
 * accounts, and the bill is kept by a tier above. `tierSlots` and Reconcile's
 * card lines both use it, so they always name the same account.
 */
export function tierBillAccountId(
  expense: BillAccounts,
  tier: ReconciliationAccountTier,
  accounts: ReconciliationAccount[],
  accountBalances: Record<string, number | undefined>,
  chosenPrimaryAccountId?: string,
): string | undefined {
  const tierAccounts = accounts.filter((a) => a.tier === tier);
  const anchor = tierBillAnchor(
    tier,
    tierAccounts,
    accountBalances,
    chosenPrimaryAccountId,
  );
  return anchor === undefined
    ? undefined
    : billAccountIn(expense, tierAccounts, anchor.id);
}

/** `tierBillAccountId` with the tier's accounts and anchor worked out. */
function billAccountIn(
  expense: BillAccounts,
  tierAccounts: ReconciliationAccount[],
  anchorId: string,
): string {
  return assignedAccountId(expense, tierAccounts) ?? anchorId;
}

const billCents = (bills: readonly TierExpense[]) =>
  bills.reduce((sum, e) => sum + dollarsToWholeCents(e.amount), 0);

/** What the Bills due before the month need, in whole cents. */
export const earlyCents = (bills: readonly TierExpense[]) =>
  billCents(bills.filter(({ early }) => early === true));

export interface TierSlotInputs {
  accountBalances: Record<string, number | undefined>;
  accounts: ReconciliationAccount[];
  /**
   * The Primary account (#1212): the user's choice, or on the second pass the
   * inferred one (`calculateAccountTargets`). While it is in Everyday it is
   * Everyday's anchor, so it carries Everyday's unassigned bills.
   */
  chosenPrimaryAccountId?: string;
  expenses: TierExpense[];
  tierTargets: TierTargets;
}

/**
 * Each tier's full target split over its accounts: each account's float plus
 * the bills it pays or holds, with what no account is chosen for and the
 * tier's remainder on its anchor. A tier with no accounts is an orphan.
 */
export function tierSlots({
  accountBalances,
  accounts,
  chosenPrimaryAccountId,
  expenses,
  tierTargets,
}: TierSlotInputs): {
  anchors: Map<ReconciliationAccountTier, string>;
  orphans: OrphanTarget[];
  slots: Slot[];
} {
  const slots: Slot[] = [];
  const orphans: OrphanTarget[] = [];
  const anchors = new Map<ReconciliationAccountTier, string>();

  for (const tier of Object.values(ReconciliationAccountTier)) {
    const tierAccounts = accounts.filter((a) => a.tier === tier);
    const tierCents = dollarsToWholeCents(tierTargets[TIER_KEYS[tier]]);
    const anchor = tierBillAnchor(
      tier,
      tierAccounts,
      accountBalances,
      chosenPrimaryAccountId,
    );
    if (anchor === undefined) {
      orphans.push({ cents: tierCents, tier });
      continue;
    }
    anchors.set(tier, anchor.id);

    const inTier = expenses.filter(
      (e) =>
        (e.inReserve === true) === (tier === ReconciliationAccountTier.Reserve),
    );
    const own = tierAccounts.map((account) => {
      const float = dollarsToWholeCents(account.targetFloat ?? 0);
      const ownBills =
        tier === ReconciliationAccountTier.LongTerm
          ? []
          : inTier.filter(
              (e) => billAccountIn(e, tierAccounts, anchor.id) === account.id,
            );
      const bills = billCents(ownBills);
      const isReserve = tier === ReconciliationAccountTier.Reserve;
      return {
        accountId: account.id,
        cents: float + bills,
        early: earlyCents(ownBills),
        float,
        holds: isReserve ? bills : 0,
        name: account.name,
        pays: isReserve ? 0 : bills,
        rest: 0,
        tier,
      };
    });
    // The anchor takes whatever the tier's target holds beyond these: Long-term's
    // remainder, and any rounding left over.
    const rest = tierCents - own.reduce((sum, s) => sum + s.cents, 0);
    const anchorSlot = own.find((s) => s.accountId === anchor.id);
    if (anchorSlot !== undefined && rest !== 0) {
      anchorSlot.cents += rest;
      anchorSlot.holds += rest;
      anchorSlot.rest = rest;
    }
    slots.push(...own);
  }
  return { anchors, orphans, slots };
}
