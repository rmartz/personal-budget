import { getDatabase, push, ref, remove, update } from "firebase/database";

import { getClientApp } from "@/lib/firebase/client";
import {
  type InvestmentTrade,
  investmentTradeToFirebase,
} from "@/lib/firebase/schema/investment-trades";
import { isValidTradeAmount } from "@/lib/investment-trades/new-trade";

function db() {
  return getDatabase(getClientApp());
}

function tradesRef(uid: string) {
  return ref(db(), `users/${uid}/investmentTrades`);
}

/** A trade to record: everything but its id and when it was recorded. */
export type NewInvestmentTrade = Omit<InvestmentTrade, "createdAt" | "id">;

/**
 * Records a month's trades together (#1080), in one write, so either all of
 * them are saved or none is. Refused when any amount isn't a positive amount
 * in whole cents.
 */
export async function createInvestmentTrades(
  uid: string,
  trades: readonly NewInvestmentTrade[],
): Promise<InvestmentTrade[]> {
  if (trades.some(({ amount }) => !isValidTradeAmount(amount))) {
    throw new Error("A trade's amount must be more than zero");
  }
  const createdAt = new Date();
  const saved = trades.map((trade) => {
    const key = push(tradesRef(uid)).key;
    if (!key) {
      throw new Error("Failed to generate investment trade key");
    }
    return { ...trade, createdAt, id: key };
  });
  await update(
    tradesRef(uid),
    Object.fromEntries(
      saved.map(({ id, ...trade }) => [id, investmentTradeToFirebase(trade)]),
    ),
  );
  return saved;
}

export async function deleteInvestmentTrade(
  uid: string,
  id: string,
): Promise<void> {
  await remove(ref(db(), `users/${uid}/investmentTrades/${id}`));
}

/** What can change on a recorded trade: its day, direction and amount. */
export type InvestmentTradeEdit = Pick<
  InvestmentTrade,
  "amount" | "date" | "kind"
>;

/**
 * Corrects a recorded trade (#1080). Its holding, settlement account and when
 * it was recorded stay as they were. Refused when the amount isn't a positive
 * amount in whole cents.
 */
export async function updateInvestmentTrade(
  uid: string,
  id: string,
  { amount, date, kind }: InvestmentTradeEdit,
): Promise<void> {
  if (!isValidTradeAmount(amount)) {
    throw new Error("A trade's amount must be more than zero");
  }
  await update(ref(db(), `users/${uid}/investmentTrades/${id}`), {
    amount,
    date,
    kind,
  });
}
