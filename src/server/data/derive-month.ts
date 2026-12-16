import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import { CASH_TIERS } from "@/lib/reconciliation/cash-tiers";
import type {
  LedgerMonthFigures,
  MonthBounds,
} from "@/lib/reconciliation/ledger-month-figures";
import { storedEntries } from "@/lib/reconciliation/reconciliation-patch";
import { calculateReconciliation } from "@/lib/reconciliation/reconciliation-result";
import type { ReconciliationOutcome } from "@/lib/reconciliation/reconciliation-types";
import {
  getReconciliationPosture,
  listInvestmentAccounts,
} from "@/server/data/investments";
import { listLedgerMonthFigures } from "@/server/data/ledger-figures";
import { getReconciliationSetup } from "@/server/data/reconciliation-setup";
import { getReconciliation } from "@/server/data/reconciliations";

/** A month's stored inputs, worked through with today's setup. */
export interface DerivedMonth {
  /** There is at least one cash account to enter a balance for. */
  hasCashAccounts: boolean;
  holdings: InvestmentAccount[];
  /** The month's stored inputs; absent if none have been entered. */
  inputs: Reconciliation | undefined;
  ledgerFigures: LedgerMonthFigures[];
  outcome: ReconciliationOutcome;
  posture: Posture;
}

/**
 * Works out a month (a validated `YYYY-MM` and its bounds) from the inputs
 * stored for it and today's setup: cash accounts, cards, expenses, holdings,
 * posture and the ledgers' figures for the month. It runs the same
 * `calculateReconciliation` that /reconcile runs in the browser over the same
 * inputs, so both show the same result. No result is stored: a change to an
 * input or to the setup shows at once.
 *
 * Fixed expenses count at their current amounts, past months included, until
 * past months are kept as fixed history (#775).
 */
export async function deriveMonth(
  uid: string,
  month: string,
  bounds: MonthBounds,
): Promise<DerivedMonth> {
  const [holdings, ledgerFigures, posture, setup, stored] = await Promise.all([
    listInvestmentAccounts(uid),
    listLedgerMonthFigures(uid, bounds),
    getReconciliationPosture(uid),
    getReconciliationSetup(uid),
    getReconciliation(uid, month),
  ]);
  const outcome = calculateReconciliation({
    ...setup,
    ...storedEntries(stored),
    holdings,
    ledgers: ledgerFigures,
    posture,
  });
  return {
    hasCashAccounts: setup.accounts.some((a) => CASH_TIERS.has(a.tier)),
    holdings,
    inputs: stored,
    ledgerFigures,
    outcome,
    posture,
  };
}
