import type { CalendarDay } from "@/lib/calendar-day";
import type { InvestmentTradeKind } from "@/lib/firebase/schema/investment-trades";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** One holding's row in the record-trades dialog (#1080). */
export interface TradeRow {
  /** Blank (undefined) means the holding wasn't traded. */
  amount?: number;
  holdingId: string;
  kind: InvestmentTradeKind;
}

/** A trade's amount: more than zero, in whole cents. */
export function isValidTradeAmount(amount: number): boolean {
  // `amount * 100` carries float dust (0.07 × 100 is 7.000000000000001).
  return (
    Number.isFinite(amount) &&
    amount > 0 &&
    Math.abs(dollarsToWholeCents(amount) - amount * 100) < 1e-6
  );
}

/** One holding's share of the month's recommended trade. */
export interface HoldingShare {
  accountId: string;
  /** To buy, or with a sale to sell: positive either way. */
  amount: number;
}

/**
 * The dialog's starting rows: one per holding in this month's recommended
 * split, pre-filled with what to buy of it, or with a sale what to sell. A
 * holding the split leaves out, or gives nothing, starts without a row, so a
 * user with many holdings sees only the ones to trade; they add any other.
 */
export function prefilledTradeRows(
  holdings: readonly Pick<InvestmentAccount, "id">[],
  recommended:
    | {
        holdingSales: readonly HoldingShare[];
        holdingSplit: readonly HoldingShare[];
        recommendedAmount: number;
      }
    | undefined,
): TradeRow[] {
  const isSale = (recommended?.recommendedAmount ?? 0) < 0;
  const split = isSale ? recommended?.holdingSales : recommended?.holdingSplit;
  const kind: InvestmentTradeKind = isSale ? "sell" : "buy";
  return holdings.flatMap(({ id }) => {
    const share = split?.find(({ accountId }) => accountId === id);
    const cents = dollarsToWholeCents(share?.amount ?? 0);
    return cents > 0 ? [{ amount: cents / 100, holdingId: id, kind }] : [];
  });
}

/**
 * A row for a holding the user adds: its recommended trade when it had one
 * (`recommendedRows`, as the dialog started), so removing and re-adding it
 * restores it; otherwise a buy with no amount yet.
 */
export function addedTradeRow(
  holdingId: string,
  recommendedRows: readonly TradeRow[] = [],
): TradeRow {
  return (
    recommendedRows.find((row) => row.holdingId === holdingId) ?? {
      holdingId,
      kind: "buy",
    }
  );
}

/**
 * The rows' net trade in dollars: buys less sales, so positive for a net buy
 * and negative for a net sale. Summed in cents, so it carries no float dust.
 */
export function netOfRows(rows: readonly TradeRow[]): number {
  const cents = rows.reduce(
    (sum, { amount, kind }) =>
      sum + (kind === "sell" ? -1 : 1) * dollarsToWholeCents(amount ?? 0),
    0,
  );
  return cents / 100;
}

/** A trade the dialog records, before its holding's settlement is added. */
export interface RowTrade {
  amount: number;
  date: CalendarDay;
  holdingId: string;
  kind: InvestmentTradeKind;
}

/** The rows with an amount, as the trades to record on `date`. */
export function tradesFromRows(
  rows: readonly TradeRow[],
  date: CalendarDay,
): RowTrade[] {
  return rows.flatMap(({ amount, holdingId, kind }) =>
    amount === undefined || amount <= 0
      ? []
      : [{ amount, date, holdingId, kind }],
  );
}
