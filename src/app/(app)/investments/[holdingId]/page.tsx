"use client";

import { useParams } from "next/navigation";
import { useState } from "react";

import { EditTradeDialog } from "@/components/investments/EditTradeDialog";
import { HoldingDetailView } from "@/components/investments/HoldingDetailView";
import { HOLDING_DETAIL_PAGE_COPY as COPY } from "@/components/investments/HoldingDetailView/HoldingDetailPage.copy";
import { HoldingValueDialog } from "@/components/investments/HoldingValueDialog";
import { useAuth } from "@/hooks/use-auth";
import { useHoldingValues } from "@/hooks/use-holding-values";
import { useInvestmentAccounts } from "@/hooks/use-investment-accounts";
import { useInvestmentTrades } from "@/hooks/use-investment-trades";
import { useRecordHoldingValue } from "@/hooks/use-record-holding-value";
import { useRecordInvestmentTrades } from "@/hooks/use-record-investment-trades";
import { todayCalendarDay } from "@/lib/calendar-day";
import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { currentHoldingValue } from "@/lib/investment-trades/current-holding-value";
import { holdingHistory } from "@/lib/investment-trades/holding-history";

export default function HoldingDetailPage() {
  const { holdingId } = useParams<{ holdingId: string }>();
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const holdings = useInvestmentAccounts(uid);
  const trades = useInvestmentTrades(uid);
  const values = useHoldingValues(uid);
  const { deleteTrade, updateTrade } = useRecordInvestmentTrades(uid);
  const { deleteValue, monthHoldingBalances, recordValue } =
    useRecordHoldingValue(uid);
  const [isRecordingValue, setIsRecordingValue] = useState(false);
  const [editing, setEditing] = useState<InvestmentTrade>();
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState<string>();

  if (authLoading || !user) return null;

  const holding = holdings.accounts.find(({ id }) => id === holdingId);
  const today = todayCalendarDay();

  async function act(action: () => Promise<void>, error: string) {
    setActionError(undefined);
    setIsBusy(true);
    try {
      await action();
    } catch {
      setActionError(error);
    } finally {
      setIsBusy(false);
    }
  }

  function handleDeleteTrade(trade: InvestmentTrade) {
    void act(() => deleteTrade(trade.id), COPY.deleteTradeError);
  }

  function handleDeleteValue(entry: HoldingValue) {
    void act(() => deleteValue(entry.id), COPY.deleteValueError);
  }

  return (
    <>
      <HoldingDetailView
        actionError={actionError}
        currentValue={currentHoldingValue({
          entered: monthHoldingBalances?.[holdingId],
          holdingId,
          today,
          trades: trades.trades,
          values: values.values,
        })}
        hasError={
          holdings.error !== undefined ||
          trades.error !== undefined ||
          values.error !== undefined
        }
        history={holdingHistory(holdingId, values.values, trades.trades)}
        holding={holding}
        isBusy={isBusy}
        isLoading={holdings.isLoading || trades.isLoading || values.isLoading}
        onDeleteTrade={handleDeleteTrade}
        onDeleteValue={handleDeleteValue}
        onEditTrade={setEditing}
        onRecordValue={() => {
          setIsRecordingValue(true);
        }}
      />
      {isRecordingValue && holding !== undefined && (
        <HoldingValueDialog
          holdingName={holding.name}
          onClose={() => {
            setIsRecordingValue(false);
          }}
          onSubmit={(date, value) => recordValue(holding.id, date, value)}
          today={today}
        />
      )}
      {editing !== undefined && holding !== undefined && (
        <EditTradeDialog
          holdingName={holding.name}
          onClose={() => {
            setEditing(undefined);
          }}
          onSubmit={(correction) => updateTrade(editing.id, correction)}
          trade={editing}
        />
      )}
    </>
  );
}
