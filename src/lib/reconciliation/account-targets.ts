import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  earlyCents,
  highestTarget,
  type Slot,
  TIER_KEYS,
  tierSlots,
} from "@/lib/reconciliation/account-slots";
import type {
  AccountTargetInputs,
  AccountTargetsResult,
} from "@/lib/reconciliation/account-target-types";
import { keepBalances } from "@/lib/reconciliation/keep-balances";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import {
  type AccountTrade,
  tradeSettlements,
} from "@/lib/reconciliation/trade-settlements";

/**
 * Each tier's tiers above it, nearest first: where its target goes when it
 * has no accounts. The Cash tiers table folds an empty tier by it too.
 */
export const TIERS_ABOVE = {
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
 * holds; bills no account is chosen for sit on the tier's anchor (the primary
 * account in Everyday, else its largest balance). A tier short of its target
 * takes the shortfall on its anchor, or the primary account in Everyday. A
 * tier with more than its target gives the excess from its largest balance
 * first. The account targets of a tier add up
 * to its target.
 *
 * The primary account is the one the user chose (`chosenPrimaryAccountId`),
 * while it is an Everyday account or there is none. Otherwise it is inferred:
 * the one the caller worked out (`inferredPrimaryAccountId`), or else the
 * Everyday account with the highest full target, ties broken by name; with no
 * Everyday account, the account with the highest full target of any tier.
 * Either way, in Everyday it is also the anchor, so it carries the bills no
 * account is chosen for. A tier with a target but no accounts keeps it in the
 * nearest tier above with accounts (Long-term, then Savings, then Everyday): on
 * the primary account in Everyday, else on that tier's anchor. With no such
 * tier, it goes on the primary account. The trade settles where Long-term's
 * target is kept, unless a holding names its own account (`tradeShares`); each
 * account's balance counts after its part of the trade. In a gap month, once
 * every balance above its floor is given, the floors are taken one account at a
 * time, highest first, each down to $0.
 *
 * Needs at least one account.
 */
export function calculateAccountTargets({
  accountBalances,
  accounts,
  chosenPrimaryAccountId,
  expenses,
  inferredPrimaryAccountId,
  plannedTargets,
  recommendedInvestment,
  recordedTradeShares = [],
  tierTargets,
  tradeShares = [],
}: AccountTargetInputs): AccountTargetsResult {
  const slotInputs = {
    accountBalances,
    accounts,
    expenses,
    tierTargets,
  };
  const firstPass = tierSlots({ ...slotInputs, chosenPrimaryAccountId });

  // Everyday holds the bills, so it is the hub when it has an account.
  const everyday = firstPass.slots.filter(
    (s) => s.tier === ReconciliationAccountTier.ShortTerm,
  );
  const candidates = everyday.length > 0 ? everyday : firstPass.slots;
  // A chosen primary never moves with the balances (#1212).
  const chosen = candidates.find(
    (slot) => slot.accountId === chosenPrimaryAccountId,
  );
  const inferred =
    candidates.find((slot) => slot.accountId === inferredPrimaryAccountId) ??
    highestTarget(candidates);
  const primaryId = (chosen ?? inferred)?.accountId;
  if (primaryId === undefined) {
    throw new Error("calculateAccountTargets needs at least one account");
  }
  // An inferred Primary account also carries Everyday's unassigned bills, as a
  // chosen one does, so Reconcile names one account for both.
  const { anchors, orphans, slots } =
    everyday.length > 0 &&
    firstPass.anchors.get(ReconciliationAccountTier.ShortTerm) !== primaryId
      ? tierSlots({ ...slotInputs, chosenPrimaryAccountId: primaryId })
      : firstPass;
  const primary = slots.find((s) => s.accountId === primaryId);
  if (primary === undefined) {
    throw new Error("calculateAccountTargets lost its primary account");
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
      early:
        tier === ReconciliationAccountTier.ShortTerm ? earlyCents(expenses) : 0,
      float: 0,
      holds: tier === ReconciliationAccountTier.ShortTerm ? 0 : cents,
      pays: tier === ReconciliationAccountTier.ShortTerm ? cents : 0,
      rest: 0,
      tier,
    });
  }

  const tradeAccountId = keeperOf(ReconciliationAccountTier.LongTerm);
  const settlements = tradeSettlements({
    accounts,
    defaultAccountId: tradeAccountId,
    shares: tradeShares,
    total: recommendedInvestment,
  });
  // The recorded trades settle the same way, through the same default.
  const recorded = tradeSettlements({
    accounts,
    defaultAccountId: tradeAccountId,
    shares: recordedTradeShares,
    total: recordedTradeShares.reduce((sum, { amount }) => sum + amount, 0),
  });
  const centsIn = (trades: AccountTrade[], id: string) =>
    dollarsToWholeCents(trades.find((t) => t.accountId === id)?.amount ?? 0);
  const settledBy = (id: string) =>
    centsIn(settlements, id) + centsIn(recorded, id);
  const settledBeforeTransfers = accounts.flatMap(({ id }) => {
    const cents = settledBy(id);
    return cents === 0 ? [] : [{ accountId: id, amount: cents / 100 }];
  });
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
          // After its part of the trade: a buy it settles raises what it
          // needs before the trade, and a sale's proceeds land in it.
          balance:
            dollarsToWholeCents(accountBalances[a.id] ?? 0) - settledBy(a.id),
          early: owned(a.id).reduce((sum, s) => sum + s.early, 0),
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
    primaryInferred: chosen === undefined,
    settledBeforeTransfers,
    tradeAccountId,
    tradeSettlements: settlements,
  };
}
