import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth, hasIsoMonthEndedEverywhere } from "@/lib/dates";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
  startingCashOf,
  startingInvestedOf,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedger } from "@/lib/firebase/schema/budget-ledgers";
import { type OrderKey, orderKeyBetween } from "@/lib/ledgers/order-key";
import { toCents } from "@/lib/reconciliation/to-cents";

/** The description a starting balance is saved with (#849). */
export const STARTING_BALANCE_DESCRIPTION = "Starting balance";

/** The money a ledger starts with (#849), in dollars, and its day. */
export interface StartingMoney {
  /** Cash the ledger starts with; negative when it starts owing (#1155). */
  startingCash?: number;
  /** Money it starts with already invested, earmarked for it. */
  startingInvested?: number;
  /** The day the starting balance is dated. */
  startedOn?: CalendarDay;
}

/**
 * The starting-balance deposit for a ledger's starting money (#849): one
 * deposit of the cash and invested money together, `kind: "startingBalance"`,
 * with the invested part as `investedAmount`, so the ledger's balance puts it
 * straight into investments past the cash cap. Undefined when both parts are
 * $0 or there is no day. Starting cash may be negative (#1155), so the
 * deposit's amount may be $0 or below. It sorts before `firstOrderOnDay`, the first order key
 * already on its day, so it stays the oldest entry when added later.
 */
export function startingBalanceOf(
  { startingCash = 0, startingInvested = 0, startedOn }: StartingMoney,
  firstOrderOnDay?: OrderKey,
): Omit<BudgetLedgerTransaction, "id" | "ledgerId"> | undefined {
  const amount = toCents(startingCash + startingInvested);
  const isEmpty =
    toCents(startingCash) === 0 && toCents(startingInvested) === 0;
  if (isEmpty || startedOn === undefined) return undefined;
  return {
    type: BudgetLedgerTransactionType.Deposit,
    date: startedOn,
    amount,
    description: STARTING_BALANCE_DESCRIPTION,
    createdAt: new Date(),
    order: orderKeyBetween(undefined, firstOrderOnDay),
    kind: "startingBalance",
    ...(startingInvested > 0
      ? { investedAmount: toCents(startingInvested) }
      : {}),
  };
}

/**
 * Refuses any edit or delete of a starting balance as a transaction (#849):
 * it changes only through Edit ledger (`startingBalanceUpdates`), which
 * keeps its cash and invested parts and checks its month is still open.
 */
export function assertNotStartingBalance(
  tx: Pick<BudgetLedgerTransaction, "kind">,
): void {
  if (tx.kind === "startingBalance") {
    throw new Error("A starting balance changes only through Edit ledger");
  }
}

/** The ledger's starting balance (#849), if it has one. */
export function startingBalanceIn<
  T extends Pick<BudgetLedgerTransaction, "kind">,
>(transactions: readonly T[]): T | undefined {
  return transactions.find((tx) => tx.kind === "startingBalance");
}

/** A starting balance's cash and invested parts, in dollars (#849). */
export interface StartingParts {
  cash: number;
  invested: number;
}

/** A starting balance's cash and invested parts (#849). */
export function startingPartsOf(
  tx: Pick<BudgetLedgerTransaction, "amount" | "investedAmount" | "kind">,
): StartingParts {
  return { cash: startingCashOf(tx), invested: startingInvestedOf(tx) };
}

/**
 * The day a ledger's starting balance belongs to (#849): the day the ledger
 * was created, or, for a ledger created before that was recorded, its
 * starting balance's own day. Undefined when neither is known.
 */
export function startingDayOf(
  ledger: Pick<BudgetLedger, "createdOn">,
  startingBalance: Pick<BudgetLedgerTransaction, "date"> | undefined,
): CalendarDay | undefined {
  return ledger.createdOn ?? startingBalance?.date;
}

/**
 * Whether a ledger's starting balance can still be set (#849): only while
 * the month of its day (`startingDayOf`) is open, so no closed month is
 * rewritten. A month has closed once it has ended everywhere
 * (`hasIsoMonthEndedEverywhere`, the boundary closing months goes by), or
 * when the server has stored a closed snapshot for it (`monthClosed`),
 * whatever this device's clock says.
 */
export function isStartingBalanceOpen(
  day: CalendarDay | undefined,
  now: Date,
  monthClosed = false,
): boolean {
  return (
    day !== undefined &&
    !monthClosed &&
    !hasIsoMonthEndedEverywhere(calendarDayMonth(day), now)
  );
}

/**
 * A ledger's starting balance parts while they can still change (#849), for
 * Edit ledger: $0 each when it has none yet. Undefined once the month of its
 * day has closed, by `now`'s clock or the server's closed snapshot
 * (`monthClosed`).
 */
export function editableStartingPartsOf(
  ledger: Pick<BudgetLedger, "createdOn">,
  transactions: readonly BudgetLedgerTransaction[],
  now: Date,
  monthClosed = false,
): StartingParts | undefined {
  const current = startingBalanceIn(transactions);
  if (
    !isStartingBalanceOpen(startingDayOf(ledger, current), now, monthClosed)
  ) {
    return undefined;
  }
  return current !== undefined
    ? startingPartsOf(current)
    : { cash: 0, invested: 0 };
}
