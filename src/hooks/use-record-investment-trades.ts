"use client";

import { useQueryClient } from "@tanstack/react-query";

import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import type { RowTrade } from "@/lib/investment-trades/new-trade";
import {
  createInvestmentTrades,
  deleteInvestmentTrade,
  type InvestmentTradeEdit,
  updateInvestmentTrade,
} from "@/services/investment-trades";

/**
 * Records, corrects and deletes investment trades (#1080), then refetches the
 * Investments page's figures, which count this month's trades. The trades
 * themselves update live (`useInvestmentTrades`).
 */
export function useRecordInvestmentTrades(uid: string) {
  const queryClient = useQueryClient();
  const refresh = () =>
    void queryClient.invalidateQueries({
      queryKey: ["investments-summary", uid],
    });

  /**
   * Saves the trades, each settling through its holding's settlement
   * account, kept with the trade as history.
   */
  const recordTrades = async (
    trades: readonly RowTrade[],
    holdings: readonly InvestmentAccount[],
  ): Promise<void> => {
    if (!uid) {
      throw new Error("Cannot record trades: user is not authenticated");
    }
    const settlementOf = new Map(
      holdings.map(({ id, settlementAccountId }) => [id, settlementAccountId]),
    );
    await createInvestmentTrades(
      uid,
      trades.map((trade) => {
        const settlementAccountId = settlementOf.get(trade.holdingId);
        return {
          ...trade,
          ...(settlementAccountId !== undefined && { settlementAccountId }),
        };
      }),
    );
    refresh();
  };

  const deleteTrade = async (id: string): Promise<void> => {
    if (!uid) {
      throw new Error("Cannot delete a trade: user is not authenticated");
    }
    await deleteInvestmentTrade(uid, id);
    refresh();
  };

  const updateTrade = async (
    id: string,
    edit: InvestmentTradeEdit,
  ): Promise<void> => {
    if (!uid) {
      throw new Error("Cannot update a trade: user is not authenticated");
    }
    await updateInvestmentTrade(uid, id, edit);
    refresh();
  };

  return { deleteTrade, recordTrades, updateTrade };
}
