import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { countsTowardTarget } from "@/lib/firebase/schema/reconciliation-expenses";
import type {
  TierExpense,
  TierTargets,
} from "@/lib/reconciliation/tier-targets";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** One account's share of its tier's target. */
export interface AccountTarget {
  accountId: string;
  /** The account's own float (`targetFloat`). */
  float: number;
  /**
   * Reserves it holds: a card's pending charges in Savings, or Long-term's
   * remainder (ledger cash and unallocated cash). Also the target of a tier
   * below that has no accounts.
   */
  holds: number;
  /** Bills it pays: expenses and card statements, in Everyday. */
  pays: number;
  /**
   * What the account should hold after the transfers: `float + pays + holds`,
   * less its share of any cash gap.
   */
  target: number;
  /**
   * The account's tier, so a closed month can list it under its tier. Absent
   * on months closed before it was stored.
   */
  tier?: ReconciliationAccountTier;
}

export interface AccountTargetsResult {
  accountTargets: AccountTarget[];
  /** The account every transfer goes to or from. */
  primaryAccountId: string;
  /** The account that settles the recommended trade. */
  tradeAccountId: string;
}

export interface AccountTargetInputs {
  accountBalances: Record<string, number | undefined>;
  accounts: ReconciliationAccount[];
  expenseAmounts: Record<string, number | undefined>;
  expenses: TierExpense[];
  /** The tier targets less the cash gap (`plannedTierTargets`). */
  plannedTargets: TierTargets;
  /** The full tier targets (`calculateTierTargets`). */
  tierTargets: TierTargets;
}

const TIER_KEYS = {
  [ReconciliationAccountTier.LongTerm]: "longTerm",
  [ReconciliationAccountTier.Reserve]: "reserve",
  [ReconciliationAccountTier.ShortTerm]: "shortTerm",
} as const satisfies Record<ReconciliationAccountTier, keyof TierTargets>;

// Each tier's tiers above it, nearest first: where its target goes when it has
// no accounts.
const TIERS_ABOVE = {
  [ReconciliationAccountTier.LongTerm]: [
    ReconciliationAccountTier.Reserve,
    ReconciliationAccountTier.ShortTerm,
  ],
  [ReconciliationAccountTier.Reserve]: [ReconciliationAccountTier.ShortTerm],
  [ReconciliationAccountTier.ShortTerm]: [],
} as const satisfies Record<
  ReconciliationAccountTier,
  readonly ReconciliationAccountTier[]
>;

// A tier's part of one account's target, in whole cents.
interface Slot {
  accountId: string;
  cents: number;
  float: number;
  holds: number;
  name: string;
  pays: number;
  tier: ReconciliationAccountTier;
}

const byName = (
  a: Pick<ReconciliationAccount, "id" | "name">,
  b: Pick<ReconciliationAccount, "id" | "name">,
) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

/**
 * The tier's account with the largest entered balance, ties broken by name:
 * it carries the tier's unassigned bills and, for Long-term, the remainder.
 */
function tierAnchor(
  accounts: ReconciliationAccount[],
  balances: Record<string, number | undefined>,
): ReconciliationAccount | undefined {
  return accounts.toSorted(
    (a, b) => (balances[b.id] ?? 0) - (balances[a.id] ?? 0) || byName(a, b),
  )[0];
}

/**
 * The account an expense names for its tier: the paying account for a bill,
 * the reserve account for pending card charges. One that is missing or in
 * another tier counts as unassigned.
 */
function assignedAccountId(
  expense: TierExpense,
  tierAccounts: ReconciliationAccount[],
): string | undefined {
  const id =
    expense.inReserve === true
      ? expense.reserveAccountId
      : expense.payingAccountId;
  return tierAccounts.some((a) => a.id === id) ? id : undefined;
}

/**
 * Splits each tier's target over its accounts. An account's target is its
 * float plus the bills it pays and the reserves it holds; what no account is
 * chosen for sits on the tier's anchor. Choices stay within a tier, so the
 * account targets of a tier add up to its target.
 *
 * The primary account is the Everyday account with the highest full target,
 * ties broken by name; with no Everyday account, the account with the highest
 * full target of any tier. A tier with a target but no accounts keeps it in
 * the nearest tier above with accounts (Long-term, then Savings, then
 * Everyday): on the primary account in Everyday, else on that tier's anchor.
 * With no such tier, it goes on the primary account. The trade settles where
 * Long-term's target is kept. In a gap month each tier's shortfall is taken from its accounts one at a
 * time, highest full target first, each down to $0 before the next.
 *
 * Needs at least one account.
 */
export function calculateAccountTargets({
  accountBalances,
  accounts,
  expenseAmounts,
  expenses,
  plannedTargets,
  tierTargets,
}: AccountTargetInputs): AccountTargetsResult {
  const counted = expenses.filter(countsTowardTarget);
  const slots: Slot[] = [];
  const orphans: { cents: number; tier: ReconciliationAccountTier }[] = [];
  const anchors = new Map<ReconciliationAccountTier, string>();

  for (const tier of Object.values(ReconciliationAccountTier)) {
    const tierAccounts = accounts.filter((a) => a.tier === tier);
    const tierCents = dollarsToWholeCents(tierTargets[TIER_KEYS[tier]]);
    const anchor = tierAnchor(tierAccounts, accountBalances);
    if (anchor === undefined) {
      orphans.push({ cents: tierCents, tier });
      continue;
    }
    anchors.set(tier, anchor.id);

    const inTier = counted.filter(
      (e) =>
        (e.inReserve === true) === (tier === ReconciliationAccountTier.Reserve),
    );
    const tierSlots = tierAccounts.map((account) => {
      const float = dollarsToWholeCents(account.targetFloat ?? 0);
      const bills =
        tier === ReconciliationAccountTier.LongTerm
          ? 0
          : inTier
              .filter(
                (e) =>
                  (assignedAccountId(e, tierAccounts) ?? anchor.id) ===
                  account.id,
              )
              .reduce(
                (sum, e) =>
                  sum +
                  dollarsToWholeCents(expenseAmounts[e.id] ?? e.typicalAmount),
                0,
              );
      const isReserve = tier === ReconciliationAccountTier.Reserve;
      return {
        accountId: account.id,
        cents: float + bills,
        float,
        holds: isReserve ? bills : 0,
        name: account.name,
        pays: isReserve ? 0 : bills,
        tier,
      };
    });
    // The anchor takes whatever the tier's target holds beyond these: Long-term's
    // remainder, and any rounding left over.
    const rest = tierCents - tierSlots.reduce((sum, s) => sum + s.cents, 0);
    const anchorSlot = tierSlots.find((s) => s.accountId === anchor.id);
    if (anchorSlot !== undefined && rest !== 0) {
      anchorSlot.cents += rest;
      anchorSlot.holds += rest;
    }
    slots.push(...tierSlots);
  }

  // Everyday holds the bills, so it is the hub when it has an account.
  const everyday = slots.filter(
    (s) => s.tier === ReconciliationAccountTier.ShortTerm,
  );
  const primary = (everyday.length > 0 ? everyday : slots).toSorted(
    (a, b) =>
      b.cents - a.cents ||
      byName(
        { id: a.accountId, name: a.name },
        {
          id: b.accountId,
          name: b.name,
        },
      ),
  )[0];
  if (primary === undefined) {
    throw new Error("calculateAccountTargets needs at least one account");
  }
  // Where a tier with no accounts keeps its target: in Everyday the primary,
  // which is there whenever Everyday has an account; in Savings its anchor.
  const keeperOf = (tier: ReconciliationAccountTier): string => {
    const own = anchors.get(tier);
    if (own !== undefined) return own;
    const above = TIERS_ABOVE[tier].find((t) => anchors.has(t));
    return above === undefined || above === ReconciliationAccountTier.ShortTerm
      ? primary.accountId
      : (anchors.get(above) ?? primary.accountId);
  };
  for (const { cents, tier } of orphans) {
    if (cents === 0) continue;
    const keeperId = keeperOf(tier);
    const keeper = slots.find((s) => s.accountId === keeperId) ?? primary;
    slots.push({
      ...keeper,
      cents,
      float: 0,
      holds: tier === ReconciliationAccountTier.ShortTerm ? 0 : cents,
      pays: tier === ReconciliationAccountTier.ShortTerm ? cents : 0,
      tier,
    });
  }

  const planned = takeGap(slots, plannedTargets);
  const accountTargets = accounts.map(({ id, tier }) => {
    const own = slots.filter((s) => s.accountId === id);
    const sum = (pick: (s: Slot) => number) =>
      own.reduce((total, s) => total + pick(s), 0) / 100;
    return {
      accountId: id,
      tier,
      float: sum((s) => s.float),
      holds: sum((s) => s.holds),
      pays: sum((s) => s.pays),
      target: own.reduce((total, s) => total + (planned.get(s) ?? 0), 0) / 100,
    };
  });

  return {
    accountTargets,
    primaryAccountId: primary.accountId,
    tradeAccountId: keeperOf(ReconciliationAccountTier.LongTerm),
  };
}

/**
 * Each slot's cents once its tier's shortfall is taken: from the slot with the
 * highest full amount first, each down to zero before the next.
 */
function takeGap(
  slots: Slot[],
  plannedTargets: TierTargets,
): Map<Slot, number> {
  const planned = new Map(slots.map((s) => [s, s.cents]));
  for (const tier of Object.values(ReconciliationAccountTier)) {
    const tierSlots = slots
      .filter((s) => s.tier === tier)
      .toSorted(
        (a, b) =>
          b.cents - a.cents ||
          byName(
            { id: a.accountId, name: a.name },
            {
              id: b.accountId,
              name: b.name,
            },
          ),
      );
    const full = tierSlots.reduce((sum, s) => sum + s.cents, 0);
    let gap = full - dollarsToWholeCents(plannedTargets[TIER_KEYS[tier]]);
    for (const slot of tierSlots) {
      if (gap <= 0) break;
      const taken = Math.min(gap, Math.max(0, slot.cents));
      planned.set(slot, slot.cents - taken);
      gap -= taken;
    }
  }
  return planned;
}
