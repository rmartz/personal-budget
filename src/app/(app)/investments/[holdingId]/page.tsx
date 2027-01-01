"use client";

import { useParams } from "next/navigation";
import { useState } from "react";

import { DeleteHistoryEntryDialog } from "@/components/investments/DeleteHistoryEntryDialog";
import { EditTradeDialog } from "@/components/investments/EditTradeDialog";
import { HoldingDetailView } from "@/components/investments/HoldingDetailView";
import { HoldingValueDialog } from "@/components/investments/HoldingValueDialog";
import { useAuth } from "@/hooks/use-auth";
import { useHoldingValues } from "@/hooks/use-holding-values";
import { useInvestmentAccounts } from "@/hooks/use-investment-accounts";
import { useInvestmentTrades } from "@/hooks/use-investment-trades";
import { useRecordHoldingValue } from "@/hooks/use-record-holding-value";
import { useRecordInvestmentTrades } from "@/hooks/use-record-investment-trades";
import { todayCalendarDay } from "@/lib/calendar-day";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { currentHoldingValue } from "@/lib/investment-trades/current-holding-value";
import {
  holdingHistory,
  type HoldingHistoryEvent,
} from "@/lib/investment-trades/holding-history";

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
  const [deleting, setDeleting] = useState<HoldingHistoryEvent>();

  if (authLoading || !user) return null;

  const holding = holdings.accounts.find(({ id }) => id === holdingId);
  const today = todayCalendarDay();

  return (
    <>
      <HoldingDetailView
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
        isLoading={holdings.isLoading || trades.isLoading || values.isLoading}
        onDelete={setDeleting}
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
      {deleting !== undefined && holding !== undefined && (
        <DeleteHistoryEntryDialog
          event={deleting}
          holdingName={holding.name}
          onClose={() => {
            setDeleting(undefined);
          }}
          onConfirm={() =>
            deleting.kind === "trade"
              ? deleteTrade(deleting.trade.id)
              : deleteValue(deleting.entry.id)
          }
        />
      )}
    </>
  );
}
