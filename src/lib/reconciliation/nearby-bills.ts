import type { PlacedNearbyPayment } from "@/lib/reconciliation/counted-bills";
import type { LedgerCashFigures } from "@/lib/reconciliation/ledgers-in-month";
import type { NearbyBills } from "@/lib/reconciliation/reconciliation-types";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** Where a nearby payment's money is, in whole cents. */
interface NearbyClaim {
  /** What its Ledger holds for it, which moves to Everyday with it. */
  fromLedger: number;
  /** What its Ledger doesn't hold yet. */
  missing: number;
  payment: PlacedNearbyPayment;
}

export interface NearbyClaims {
  claims: NearbyClaim[];
  /** Cash that moves from the Ledgers to Everyday, in dollars. */
  fromLedgers: number;
  /**
   * The part of what is missing that deposits scheduled for the same Ledgers
   * will bring, in dollars. It is counted with the Bill, not as scheduled.
   */
  fromScheduled: number;
  /** What the Ledgers don't hold yet for the payments not paid, in dollars. */
  missing: number;
}

export interface NearbyClaimsInput {
  ledgers: readonly LedgerCashFigures[];
  /** By date: an earlier payment takes its Ledger's cash first. */
  nearby: readonly PlacedNearbyPayment[];
  /** What scheduled deposits add to each Ledger's cash (`LedgerCounts`). */
  scheduledCash?: Record<string, number>;
  /** What they add in all, the most `fromScheduled` can be. */
  scheduledCashTotal: number;
}

/**
 * What the Bill payments due just outside the month need (#1360). The Ledgers'
 * figures don't count them, so that one the Ledger hasn't collected for can't
 * make it sell: what the Ledger holds moves to Everyday, and the rest waits for
 * the cash no Ledger holds (`holdNearbyBills`). One the figures do count is held
 * in full like the month's own, so it isn't here.
 */
export function nearbyClaims({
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
  let fromScheduled = 0;
  const claims = nearby
    .filter(({ isInLedgerFigures }) => !isInLedgerFigures)
    .map((payment): NearbyClaim => {
      const { ledgerId } = payment;
      const amount = dollarsToWholeCents(payment.amount);
      const held = cashLeft.get(ledgerId) ?? 0;
      const fromLedger = Math.min(amount, held);
      cashLeft.set(ledgerId, held - fromLedger);
      const missing = amount - fromLedger;
      const arriving = toArrive.get(ledgerId) ?? 0;
      const scheduled = Math.min(missing, arriving, scheduledLeft);
      toArrive.set(ledgerId, arriving - scheduled);
      scheduledLeft -= scheduled;
      fromScheduled += scheduled;
      return { fromLedger, missing, payment };
    });
  return {
    claims,
    fromLedgers: claims.reduce((sum, c) => sum + c.fromLedger, 0) / 100,
    fromScheduled: fromScheduled / 100,
    missing:
      claims
        .filter(({ payment }) => !payment.isPaid)
        .reduce((sum, c) => sum + c.missing, 0) / 100,
  };
}

/**
 * What Everyday holds for each nearby payment not paid: its Ledger's part, then
 * as much of the rest as `spare`, the cash no Ledger holds, covers. Income has
 * to bring what is still to come, so nothing is sold for it.
 */
export function holdNearbyBills(
  { claims }: Pick<NearbyClaims, "claims">,
  spare: number,
): NearbyBills & { payments: PlacedNearbyPayment[] } {
  let left = Math.max(0, dollarsToWholeCents(spare));
  let stillToCome = 0;
  const payments = claims
    .filter(({ payment }) => !payment.isPaid)
    .map(({ fromLedger, missing, payment }) => {
      const fromSpare = Math.min(missing, left);
      left -= fromSpare;
      stillToCome += missing - fromSpare;
      return { ...payment, amount: (fromLedger + fromSpare) / 100 };
    });
  return {
    held: payments.map(({ amount, id }) => ({ amount, id })),
    payments,
    stillToCome: stillToCome / 100,
  };
}
