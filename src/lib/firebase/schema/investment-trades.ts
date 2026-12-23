import { z } from "zod";

import { calendarDaySchema } from "@/lib/calendar-day";
import { formatIsoTimestamp, parseIsoTimestamp } from "@/lib/dates";

/**
 * A buy or sale of one investment holding, as the user made it (#1080).
 * Stored at `users/{uid}/investmentTrades/{tradeId}`, a flat collection so a
 * trade outlives the holding it names, and a new `kind` is a new value, not a
 * new shape. The month a trade counts in is its `date`'s month.
 */
export const INVESTMENT_TRADE_KINDS = ["buy", "sell"] as const;

export type InvestmentTradeKind = (typeof INVESTMENT_TRADE_KINDS)[number];

const FirebaseInvestmentTradeSchema = z.object({
  amount: z.number().positive(),
  createdAt: z.iso.datetime(),
  date: calendarDaySchema,
  holdingId: z.string().min(1),
  kind: z.enum(INVESTMENT_TRADE_KINDS),
  settlementAccountId: z.string().optional(),
});

export type FirebaseInvestmentTrade = z.infer<
  typeof FirebaseInvestmentTradeSchema
>;

export interface InvestmentTrade {
  /** Dollars traded, always more than zero: `kind` gives the direction. */
  amount: number;
  createdAt: Date;
  /** The user's local `YYYY-MM-DD` day of the trade. */
  date: string;
  holdingId: string;
  id: string;
  kind: InvestmentTradeKind;
  /**
   * The cash account the trade settled through, copied from the holding when
   * it was recorded; absent when the holding named none, so it settled
   * through the month's inferred trade account.
   */
  settlementAccountId?: string;
}

export function investmentTradeToFirebase(
  trade: Omit<InvestmentTrade, "id">,
): FirebaseInvestmentTrade {
  return {
    amount: trade.amount,
    createdAt: formatIsoTimestamp(trade.createdAt),
    date: trade.date,
    holdingId: trade.holdingId,
    kind: trade.kind,
    ...(trade.settlementAccountId !== undefined && {
      settlementAccountId: trade.settlementAccountId,
    }),
  };
}

export function firebaseToInvestmentTrade(
  id: string,
  data: unknown,
): InvestmentTrade {
  const parsed = FirebaseInvestmentTradeSchema.parse(data);
  return {
    amount: parsed.amount,
    createdAt: parseIsoTimestamp(parsed.createdAt),
    date: parsed.date,
    holdingId: parsed.holdingId,
    id,
    kind: parsed.kind,
    ...(parsed.settlementAccountId !== undefined && {
      settlementAccountId: parsed.settlementAccountId,
    }),
  };
}
