import {
  billExpense,
  isHeld,
  type PlacedNearbyPayment,
} from "@/lib/reconciliation/counted-bills";
import type {
  LedgerCashFigures,
  LedgerInvestedFigures,
} from "@/lib/reconciliation/ledgers-in-month";
import type { NearbyBills } from "@/lib/reconciliation/reconciliation-types";
import type { TierExpense } from "@/lib/reconciliation/tier-targets";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** Where a nearby payment's money is, in whole cents. */
interface NearbyClaim {
  /**
   * What its Ledger's cash covered on its due day, for one due before the
   * month. The Ledger figures count it as spent already (`earlyBills`).
   */
  covered: number;
  /** What its Ledger holds for it, which moves to Everyday with it. */
  fromLedger: number;
  /** What its Ledger doesn't hold yet. */
  missing: number;
  payment: PlacedNearbyPayment;
  /** The part of `missing` that deposits scheduled for its Ledger will bring. */
  scheduled: number;
}

export interface NearbyClaims {
  claims: NearbyClaim[];
  /** What the Ledgers hold for the payments still held, in dollars. */
  fromLedgers: number;
  /**
   * The part of what is missing that deposits scheduled for the same Ledgers
   * will bring, in dollars. It is counted with the Bill, not as scheduled.
   */
  fromScheduled: number;
  /** What the Ledgers don't hold yet for the payments still held, in dollars. */
  missing: number;
  /** What the ones no longer held took from their Ledgers' cash, in dollars. */
  paidFromLedgers: number;
}

export interface NearbyClaimsInput {
  /** What the Ledger figures count of the early ones (`LedgerCounts`). */
  earlyBills?: Record<string, number>;
  ledgers: readonly LedgerCashFigures[];
  /**
   * By date: an earlier payment takes its Ledger's cash first, after the paid
   * ones, whose money has already left. That includes those paid but still held
   * (`isHeld`), so entering the balance later takes no other payment's Ledger
   * cash while the accounts cover them all.
   */
  nearby: readonly PlacedNearbyPayment[];
  /** What scheduled deposits add to each Ledger's cash (`LedgerCounts`). */
  scheduledCash?: Record<string, number>;
  /** What they add in all, the most `fromScheduled` can be. */
  scheduledCashTotal: number;
}

/**
 * What the Bill payments due just outside the month need (#1360). What an early
 * one's Ledger covered on its due day is held like the month's own Bills
 * (`coveredExpenses`). The Ledgers' figures don't count the rest, so that one
 * the Ledger hasn't collected for can't make it sell: what the Ledger holds
 * moves to Everyday, and what is missing waits for the cash no Ledger holds
 * (`holdNearbyBills`).
 */
export function nearbyClaims({
  earlyBills = {},
  ledgers,
  nearby,
  scheduledCash = {},
  scheduledCashTotal,
}: NearbyClaimsInput): NearbyClaims {
  const cashLeft = new Map(
    ledgers.map(({ cashBalance, ledgerId }) => [
      ledgerId,
      Math.max(0, dollarsToWholeCents(cashBalance)),
    ]),
  );
  const toArrive = new Map(
    Object.entries(scheduledCash).map(([id, amount]) => [
      id,
      dollarsToWholeCents(amount),
    ]),
  );
  let scheduledLeft = Math.max(0, dollarsToWholeCents(scheduledCashTotal));
  const claimOf = (payment: PlacedNearbyPayment): NearbyClaim => {
    const { id, ledgerId } = payment;
    const amount = dollarsToWholeCents(payment.amount);
    const held = cashLeft.get(ledgerId) ?? 0;
    const covered = Math.min(amount, dollarsToWholeCents(earlyBills[id] ?? 0));
    const fromLedger = Math.min(amount - covered, held);
    cashLeft.set(ledgerId, held - fromLedger);
    const missing = amount - covered - fromLedger;
    const arriving = toArrive.get(ledgerId) ?? 0;
    const scheduled = Math.min(missing, arriving, scheduledLeft);
    toArrive.set(ledgerId, arriving - scheduled);
    scheduledLeft -= scheduled;
    return { covered, fromLedger, missing, payment, scheduled };
  };
  const paid = nearby.filter(({ isPaid }) => isPaid).map(claimOf);
  const unpaid = nearby.filter(({ isPaid }) => !isPaid).map(claimOf);
  return totalsOf([...paid, ...unpaid]);
}

/** What Everyday holds in full for the early payments it still holds. */
export function coveredExpenses({
  claims,
}: Pick<NearbyClaims, "claims">): TierExpense[] {
  return claims
    .filter(({ covered, payment }) => covered > 0 && isHeld(payment))
    .map(({ covered, payment }) => ({
      ...billExpense({ ...payment, amount: covered / 100 }),
      early: true,
    }));
}

function totalsOf(claims: NearbyClaim[]): NearbyClaims {
  const sum = (centsOf: (claim: NearbyClaim) => number) =>
    claims.reduce((total, claim) => total + centsOf(claim), 0) / 100;
  return {
    claims,
    fromLedgers: sum(({ fromLedger, payment }) =>
      isHeld(payment) ? fromLedger : 0,
    ),
    fromScheduled: sum(({ scheduled }) => scheduled),
    missing: sum(({ missing, payment }) => (isHeld(payment) ? missing : 0)),
    paidFromLedgers: sum(({ fromLedger, payment }) =>
      isHeld(payment) ? 0 : fromLedger,
    ),
  };
}

/**
 * `nearby` with `amount` of the Ledgers' cash left where it is, the latest
 * payments' first. A month short of cash takes the gap from the Ledgers' cash
 * before Reserves, so a Bill it needn't pay yet can't draw on them.
 */
export function leaveInLedgers(
  nearby: NearbyClaims,
  amount: number,
): NearbyClaims {
  let left = Math.max(0, dollarsToWholeCents(amount));
  return totalsOf(
    nearby.claims
      .toReversed()
      .map((claim) => {
        const kept = isHeld(claim.payment)
          ? Math.min(left, claim.fromLedger)
          : 0;
        left -= kept;
        return {
          ...claim,
          fromLedger: claim.fromLedger - kept,
          missing: claim.missing + kept,
        };
      })
      .toReversed(),
  );
}

/**
 * What Everyday holds for each nearby payment still held, besides what was
 * covered on its due day (`coveredExpenses`): its Ledger's part, then as much of
 * the rest as `spare`, the cash no Ledger holds, covers. Nothing is sold for
 * what is left while the payment is held. Once its money has left the balances
 * the accounts are short by that part, which a sale can then cover.
 */
export function holdNearbyBills(
  { claims }: Pick<NearbyClaims, "claims">,
  spare: number,
): PlacedNearbyPayment[] {
  let left = Math.max(0, dollarsToWholeCents(spare));
  return claims
    .filter(({ payment }) => isHeld(payment))
    .map(({ fromLedger, missing, payment }) => {
      const fromSpare = Math.min(missing, left);
      left -= fromSpare;
      return { ...payment, amount: (fromLedger + fromSpare) / 100 };
    });
}

/**
 * What was held for each nearby payment (`holdNearbyBills`), and where the rest
 * of it stands: invested in its Ledger, as far as `holdingsWorth` goes, or not
 * covered. What a scheduled deposit is to bring isn't covered yet.
 */
export function nearbyBillsResult({
  held,
  holdingsWorth,
  ledgers,
  nearby: { claims },
}: {
  held: readonly PlacedNearbyPayment[];
  /** What the holdings are worth after the month's trade. */
  holdingsWorth: number;
  ledgers: readonly LedgerInvestedFigures[];
  nearby: Pick<NearbyClaims, "claims">;
}): NearbyBills {
  const investedLeft = new Map(
    ledgers.map(({ investmentBalance, ledgerId }) => [
      ledgerId,
      Math.max(0, dollarsToWholeCents(investmentBalance)),
    ]),
  );
  let worthLeft = Math.max(0, dollarsToWholeCents(holdingsWorth));
  let investedTotal = 0;
  let notCovered = 0;
  const rows = held.map(({ amount, id, ledgerId }) => {
    const claim = claims.find(({ payment }) => payment.id === id);
    const needed = claim === undefined ? 0 : claim.fromLedger + claim.missing;
    const uncovered = needed - dollarsToWholeCents(amount);
    const own = investedLeft.get(ledgerId) ?? 0;
    const invested = Math.min(
      Math.max(0, uncovered - (claim?.scheduled ?? 0)),
      own,
      worthLeft,
    );
    investedLeft.set(ledgerId, own - invested);
    worthLeft -= invested;
    investedTotal += invested;
    notCovered += uncovered - invested;
    return {
      amount: ((claim?.covered ?? 0) + dollarsToWholeCents(amount)) / 100,
      id,
      ...(invested > 0 && { invested: invested / 100 }),
    };
  });
  return {
    held: rows,
    ...(investedTotal > 0 && { invested: investedTotal / 100 }),
    notCovered: notCovered / 100,
  };
}
