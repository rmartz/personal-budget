import { z } from "zod";

import { type CalendarDay, calendarDaySchema } from "@/lib/calendar-day";
import { formatIsoTimestamp, parseIsoTimestamp } from "@/lib/dates";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type {
  ReconciliationOutcome,
  ReconciliationResult,
} from "@/lib/reconciliation/reconciliation-types";
import { TRADE_RULES } from "@/lib/reconciliation/trade-breakdown";

/*
 * A month kept as fixed history: `users/{uid}/reconciliations/{YYYY-MM}/closed`,
 * written once by the server when the month has ended in every timezone and
 * never recomputed (`closeEndedMonths`). It holds everything the closed month
 * shows, so later changes to the setup never rewrite it: each row's name and
 * the value it counted at, and the engine's outcome at close.
 *
 * Lists are stored as RTDB arrays (an empty one reads back absent) and every
 * optional field may be absent, so the shape can grow without a migration.
 */

const listOf = <T extends z.ZodType>(item: T) => z.array(item).default([]);

const tierAmountsSchema = z.object({
  longTerm: z.number(),
  reserve: z.number(),
  shortTerm: z.number(),
});

const tierSchema = z.enum(ReconciliationAccountTier);

const resultSchema = z.object({
  // Absent from months closed before per-account targets: see
  // `ReconciliationResult`.
  accountTargets: z
    .array(
      z.object({
        accountId: z.string(),
        float: z.number(),
        holds: z.number(),
        pays: z.number(),
        target: z.number(),
        tier: tierSchema.optional(),
      }),
    )
    .optional(),
  accountTransfers: z
    .array(
      z.object({
        amount: z.number(),
        fromAccountId: z.string(),
        toAccountId: z.string(),
      }),
    )
    .optional(),
  cashBalances: tierAmountsSchema,
  cashGap: z.number(),
  grossInvestmentTarget: z.number(),
  holdingAllocations: listOf(
    z.object({ accountId: z.string(), allocatedAmount: z.number() }),
  ),
  holdingSales: z
    .array(z.object({ accountId: z.string(), allocatedAmount: z.number() }))
    .optional(),
  holdingsTotal: z.number().optional(),
  investmentMargin: z.number(),
  ledgerCash: z.number(),
  ledgerInvestedTotal: z.number().optional(),
  primaryAccountId: z.string().optional(),
  primaryInferred: z.boolean().optional(),
  recommendedInvestment: z.number(),
  recordedHoldingTrades: z
    .array(z.object({ amount: z.number(), holdingId: z.string() }))
    .optional(),
  recordedSettlements: z
    .array(z.object({ accountId: z.string(), amount: z.number() }))
    .optional(),
  // Absent when there were none, and on months closed before #1360.
  nearbyBills: z
    .object({
      held: listOf(
        z.object({
          amount: z.number(),
          id: z.string(),
          invested: z.number().optional(),
        }),
      ),
      invested: z.number().optional(),
      notCovered: z.number(),
    })
    .optional(),
  // Absent when nothing was scheduled, and on months closed before #1359.
  scheduledDeposits: z
    .object({ amount: z.number(), notCovered: z.number() })
    .optional(),
  tierTargets: tierAmountsSchema,
  tierTransfers: listOf(
    z.object({ amount: z.number(), from: tierSchema, to: tierSchema }),
  ),
  trade: z
    .object({
      ahead: z.number(),
      alreadyInvestedThisMonth: z.number(),
      amount: z.number(),
      behind: z.number().optional(),
      cashGap: z.number(),
      freeCash: z.number().optional(),
      ledgerTarget: z.number().optional(),
      margin: z.number(),
      nearbyBills: z.number().optional(),
      notInvested: z.number().optional(),
      posture: z.enum(Posture),
      rule: z.enum(TRADE_RULES),
      saleAlreadyInCash: z.number().optional(),
      scheduledDeposits: z.number().optional(),
      scheduledToInvest: z.number().optional(),
    })
    .optional(),
  tradeAccountId: z.string().optional(),
  tradeSettlements: z
    .array(z.object({ accountId: z.string(), amount: z.number() }))
    .optional(),
  unallocatedCash: z.number(),
});

const outcomeSchema = z.object({
  completeness: z.object({
    isComplete: z.boolean(),
    missingAccountIds: listOf(z.string()),
  }),
  estimatedExpenseIds: listOf(z.string()),
  estimatedHoldingIds: z.array(z.string()).optional(),
  holdingsNeeded: z.boolean(),
  missingCardIds: listOf(z.string()),
  missingHoldingIds: listOf(z.string()),
  result: resultSchema.optional(),
});

const rowSchema = { id: z.string(), name: z.string() };

const expenseRowSchema = z.object({
  ...rowSchema,
  amount: z.number(),
  estimated: z.literal(true).optional(),
  // A Bill's payment (#1291); absent on months closed before it. A bad
  // value reads as none, so it can't hide the month.
  billId: z.string().optional().catch(undefined),
  dueOn: calendarDaySchema.optional().catch(undefined),
  held: z.literal(true).optional().catch(undefined),
  ledgerId: z.string().optional().catch(undefined),
  paid: z.literal(true).optional().catch(undefined),
});

const FirebaseClosedMonthSchema = z.object({
  accounts: listOf(z.object({ ...rowSchema, balance: z.number().optional() })),
  alreadyInvested: z.number().optional(),
  cards: listOf(
    z.object({
      ...rowSchema,
      statementBalance: z.number().optional(),
      totalBalance: z.number().optional(),
    }),
  ),
  closedAt: z.iso.datetime(),
  expenses: listOf(expenseRowSchema),
  // Absent when there were none, and on months closed before #1360.
  nearbyExpenses: z.array(expenseRowSchema).optional(),
  holdings: listOf(
    z.object({
      ...rowSchema,
      balance: z.number().optional(),
      estimated: z.literal(true).optional(),
    }),
  ),
  outcome: outcomeSchema,
  posture: z.enum(Posture),
});

type FirebaseClosedMonth = z.input<typeof FirebaseClosedMonthSchema>;

/** A row of a closed month, with the name it had when the month closed. */
export interface ClosedMonthRow {
  id: string;
  name: string;
}

/** A cash account or holding of a closed month; balance absent if not entered. */
export interface ClosedMonthBalanceRow extends ClosedMonthRow {
  balance?: number;
}

/** A holding of a closed month, and the balance it counted at. */
export interface ClosedMonthHoldingRow extends ClosedMonthBalanceRow {
  /** No balance was entered, so its estimate was used (#1080). */
  estimated: boolean;
}

export interface ClosedMonthCardRow extends ClosedMonthRow {
  statementBalance?: number;
  totalBalance?: number;
}

/**
 * A bill of the month, and the amount it had when the month closed. Since
 * #1291 it is one payment of a Bill, whose `id` is the payment's transaction
 * id; the optional fields are set only then.
 */
export interface ClosedMonthExpenseRow extends ClosedMonthRow {
  amount: number;
  /** The Bill the payment was of. */
  billId?: string;
  /** The day the payment was dated. */
  dueOn?: CalendarDay;
  /** The amount was the expected one, which the user never entered or edited. */
  estimated: boolean;
  /**
   * It was `paid`, but the balance it left was from before that (#1384), so
   * Everyday still held its cash. Absent otherwise.
   */
  held?: true;
  /** The Ledger that paid it. */
  ledgerId?: string;
  /**
   * It counted as paid (#1352), so Everyday held no cash for it unless it is
   * also `held`. Absent when it wasn't paid, and on months closed before it.
   */
  paid?: true;
}

export interface ClosedMonth {
  /** The cash accounts the month listed. */
  accounts: ClosedMonthBalanceRow[];
  alreadyInvested: number;
  cards: ClosedMonthCardRow[];
  closedAt: Date;
  /**
   * Since #1291, every Bill payment dated in the month, each held in
   * Everyday unless it is `paid` and not `held`. Those due just outside it are
   * in `nearbyExpenses`. A month that holds all of the next month's Bills
   * (#1342) can say so in an optional field of its own: absent means this
   * month's.
   */
  expenses: ClosedMonthExpenseRow[];
  holdings: ClosedMonthHoldingRow[];
  /**
   * The Bill payments due just outside the month that it held or counted as
   * paid too (#1360). What it held for each is in the outcome's `nearbyBills`.
   * Absent when there were none, and on months closed before.
   */
  nearbyExpenses?: ClosedMonthExpenseRow[];
  outcome: ReconciliationOutcome;
  /** The posture the outcome was worked out under. */
  posture: Posture;
}

/**
 * An empty list reads back absent, so a month closed with account targets but
 * nothing to move gets its empty `accountTransfers` back. Without targets it
 * closed before them, and keeps none.
 */
function withAccountTransfers(
  result: z.output<typeof resultSchema>,
): ReconciliationResult {
  return result.accountTargets === undefined
    ? result
    : { ...result, accountTransfers: result.accountTransfers ?? [] };
}

function expenseFromFirebase({
  estimated,
  ...row
}: z.output<typeof expenseRowSchema>): ClosedMonthExpenseRow {
  return { ...definedOnly(row), estimated: estimated === true };
}

function expenseToFirebase({
  estimated,
  ...row
}: ClosedMonthExpenseRow): z.input<typeof expenseRowSchema> {
  return {
    ...definedOnly(row),
    ...(estimated ? { estimated: true as const } : {}),
  };
}

export function firebaseToClosedMonth(data: unknown): ClosedMonth {
  const parsed = FirebaseClosedMonthSchema.parse(data);
  return {
    accounts: parsed.accounts,
    alreadyInvested: parsed.alreadyInvested ?? 0,
    cards: parsed.cards,
    closedAt: parseIsoTimestamp(parsed.closedAt),
    expenses: parsed.expenses.map(expenseFromFirebase),
    holdings: parsed.holdings.map(({ estimated, ...row }) => ({
      ...row,
      estimated: estimated === true,
    })),
    ...(parsed.nearbyExpenses !== undefined && {
      nearbyExpenses: parsed.nearbyExpenses.map(expenseFromFirebase),
    }),
    outcome: {
      ...parsed.outcome,
      result:
        parsed.outcome.result === undefined
          ? undefined
          : withAccountTransfers(parsed.outcome.result),
    },
    posture: parsed.posture,
  };
}

// RTDB refuses `undefined`, so each optional field is written only when set.
function definedOnly<T extends object>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined),
  ) as T;
}

function resultToFirebase(result: ReconciliationResult) {
  return definedOnly({
    ...result,
    trade: result.trade === undefined ? undefined : definedOnly(result.trade),
  });
}

export function closedMonthToFirebase(
  closed: ClosedMonth,
): FirebaseClosedMonth {
  const { outcome } = closed;
  return {
    accounts: closed.accounts.map(definedOnly),
    alreadyInvested: closed.alreadyInvested,
    cards: closed.cards.map(definedOnly),
    closedAt: formatIsoTimestamp(closed.closedAt),
    expenses: closed.expenses.map(expenseToFirebase),
    holdings: closed.holdings.map(({ estimated, ...row }) => ({
      ...definedOnly(row),
      ...(estimated ? { estimated: true as const } : {}),
    })),
    ...(closed.nearbyExpenses !== undefined && {
      nearbyExpenses: closed.nearbyExpenses.map(expenseToFirebase),
    }),
    outcome: definedOnly({
      ...outcome,
      result:
        outcome.result === undefined
          ? undefined
          : resultToFirebase(outcome.result),
    }),
    posture: closed.posture,
  };
}
