"use client";

import { useRealtimeSubscription } from "@/hooks/use-realtime-subscription";
import {
  firebaseToInvestmentTrade,
  type InvestmentTrade,
} from "@/lib/firebase/schema/investment-trades";
import { readCollection } from "@/lib/firebase/schema/parse-collection";

interface InvestmentTradesRead {
  /** Some stored trades couldn't be read, so `trades` leaves them out. */
  hasUnreadable: boolean;
  trades: InvestmentTrade[];
}

const NOTHING_READ: InvestmentTradesRead = {
  hasUnreadable: false,
  trades: [],
};

function readTrades(value: unknown): InvestmentTradesRead {
  const { hasUnreadable, records } = readCollection(
    "investmentTrades",
    value,
    firebaseToInvestmentTrade,
  );
  return { hasUnreadable, trades: records };
}

/** Every investment trade the user recorded (#1080), kept up to date. */
export function useInvestmentTrades(uid: string) {
  const { data, isLoading, error } = useRealtimeSubscription(
    uid ? `users/${uid}/investmentTrades` : undefined,
    (snapshot) =>
      snapshot.exists() ? readTrades(snapshot.val()) : NOTHING_READ,
  );

  return { ...(data ?? NOTHING_READ), isLoading, error };
}
