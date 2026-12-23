import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import {
  byName,
  type Slot,
  TIER_KEYS,
  tierSlots,
} from "@/lib/reconciliation/account-slots";
import { keepBalances } from "@/lib/reconciliation/keep-balances";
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
   * What it holds beyond its float and bills: a card's pending charges in
   * Savings, the target of a tier with no accounts that it keeps, and the
   * balance it keeps above those.
   */
  holds: number;
  /** Bills it pays: expenses and card statements, in Everyday. */
  pays: number;
  /**
   * What the account should hold after the transfers: `float + pays + holds`,
   * less what it gives up in a cash gap.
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
  /** The trade the settling account makes: a buy (+) leaves it. */
  recommendedInvestment: number;
  /** The full tier targets (`calculateTierTargets`). */
  tierTargets: TierTargets;
}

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

/**
 * Splits each tier's target over its accounts so that accounts keep their
 * balances unless another tier needs the money (`keepBalances`). Each account
 * must hold at least its float plus the bills it pays and the reserves it
 * holds; bills no account is chosen for sit on the tier's anchor (its largest
 * balance). A tier short of its target takes the shortfall on its anchor, or
 * the primary account in Everyday. A tier with more than its target gives the
 * excess from its largest balance first. The account targets of a tier add up
 * to its target.
 *
 * The primary account is the Everyday account with the highest full target,
 * ties broken by name; with no Everyday account, the account with the highest
 * full target of any tier. A tier with a target but no accounts keeps it in
 * the nearest tier above with accounts (Long-term, then Savings, then
 * Everyday): on the primary account in Everyday, else on that tier's anchor.
 * With no such tier, it goes on the primary account. The trade settles where
 * Long-term's target is kept, and its balance there counts after the trade.
 * In a gap month, once every balance above its floor is given, the floors are
 * taken one account at a time, highest first, each down to $0.
 *
 * Needs at least one account.
 */
export function calculateAccountTargets({
  accountBalances,
  accounts,
  expenseAmounts,
  expenses,
  plannedTargets,
  recommendedInvestment,
  tierTargets,
}: AccountTargetInputs): AccountTargetsResult {
  const { anchors, orphans, slots } = tierSlots({
    accountBalances,
    accounts,
    expenseAmounts,
    expenses,
    tierTargets,
  });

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
      rest: 0,
      tier,
    });
  }

  const tradeAccountId = keeperOf(ReconciliationAccountTier.LongTerm);
  const owned = (id: string) => slots.filter((s) => s.accountId === id);
  // What an account must hold: its float and the bills it pays or holds,
  // including those chosen for it (payingAccountId, reserveAccountId) and the
  // target of a tier with no accounts that it keeps. A tier's remainder is not
  // tied to an account, so it is left out.
  const floorOf = (id: string) =>
    owned(id).reduce((sum, s) => sum + s.cents - s.rest, 0);
  const tierOf = (id: string) => accounts.find((a) => a.id === id)?.tier;
  const plannedCents = (tier: ReconciliationAccountTier) =>
    dollarsToWholeCents(plannedTargets[TIER_KEYS[tier]]);
  const kept = keepBalances(
    [...anchors].map(([tier, anchorId]) => ({
      // Everyday's shortfall is sent to the primary account, which makes
      // every transfer.
      anchorId:
        tier === ReconciliationAccountTier.ShortTerm
          ? primary.accountId
          : anchorId,
      members: accounts
        .filter((a) => a.tier === tier)
        .map((a) => ({
          accountId: a.id,
          balance:
            dollarsToWholeCents(accountBalances[a.id] ?? 0) -
            (a.id === tradeAccountId
              ? dollarsToWholeCents(recommendedInvestment)
              : 0),
          floor: floorOf(a.id),
          name: a.name,
        })),
      target:
        plannedCents(tier) +
        orphans
          .filter((o) => tierOf(keeperOf(o.tier)) === tier)
          .reduce((sum, o) => sum + plannedCents(o.tier), 0),
    })),
  );

  const accountTargets = accounts.map(({ id, tier }) => {
    const own = owned(id);
    const sum = (pick: (s: Slot) => number) =>
      own.reduce((total, s) => total + pick(s), 0);
    const target = kept.get(id) ?? 0;
    return {
      accountId: id,
      tier,
      float: sum((s) => s.float) / 100,
      holds:
        (sum((s) => s.holds - s.rest) + Math.max(0, target - floorOf(id))) /
        100,
      pays: sum((s) => s.pays) / 100,
      target: target / 100,
    };
  });

  return {
    accountTargets,
    primaryAccountId: primary.accountId,
    tradeAccountId,
  };
}
