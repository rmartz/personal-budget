"use client";

import { useState } from "react";

import { PageContainer } from "@/components/app-shell/PageContainer";
import {
  DeleteHoldingDialog,
  HoldingDialog,
  InvestmentsView,
  RecordTradesDialog,
} from "@/components/investments";
import {
  POSTURE_CARD_COPY,
  TARGET_ALLOCATION_COPY,
} from "@/components/investments/copy";
import { DeleteHistoryEntryDialog } from "@/components/investments/DeleteHistoryEntryDialog";
import { MonthBalanceDialog } from "@/components/month-balance/MonthBalanceDialog";
import { useAuth } from "@/hooks/use-auth";
import { useCreateInvestmentAccount } from "@/hooks/use-create-investment-account";
import { useDeleteInvestmentAccount } from "@/hooks/use-delete-investment-account";
import { useInvestmentTrades } from "@/hooks/use-investment-trades";
import { useInvestmentsSummary } from "@/hooks/use-investments-summary";
import { useMonthBalances } from "@/hooks/use-month-balances";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import { useRecordInvestmentTrades } from "@/hooks/use-record-investment-trades";
import { useUpdateInvestmentAccount } from "@/hooks/use-update-investment-account";
import { useUpdateReconciliationPosture } from "@/hooks/use-update-reconciliation-posture";
import { todayCalendarDay } from "@/lib/calendar-day";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import { prefilledTradeRows } from "@/lib/investment-trades/new-trade";
import { tradesInMonth } from "@/lib/reconciliation/net-traded";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

export default function InvestmentsPage() {
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const {
    accounts,
    holdingSnapshot,
    isLoading,
    ledgerFigures,
    loadFailed,
    posture,
    refreshFailed,
    scheduledDeposits,
    summary,
  } = useInvestmentsSummary(uid);
  const newHolding = useCreateInvestmentAccount(uid);
  const { updateOne } = useUpdateInvestmentAccount(uid);
  const { deleteOne } = useDeleteInvestmentAccount(uid);
  const monthBalances = useMonthBalances(uid);
  // The cash accounts a holding can settle through (#1186).
  const { loadedAccounts } = useReconciliationAccounts(uid);
  const { isSubmitting: isSavingPosture, setPosture } =
    useUpdateReconciliationPosture(uid);
  const { trades } = useInvestmentTrades(uid);
  const { deleteTrade, recordTrades } = useRecordInvestmentTrades(uid);

  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<InvestmentAccount | undefined>(
    undefined,
  );
  const [valueHolding, setValueHolding] = useState<
    InvestmentAccount | undefined
  >(undefined);
  const [deleting, setDeleting] = useState<InvestmentAccount | undefined>(
    undefined,
  );
  const [postureError, setPostureError] = useState<string | undefined>(
    undefined,
  );
  const [isRecordingTrades, setIsRecordingTrades] = useState(false);
  const [deletingTrade, setDeletingTrade] = useState<InvestmentTrade>();

  if (authLoading || !user) {
    return null;
  }

  const { recommendation } = summary;
  const initialTradeRows = prefilledTradeRows(
    accounts,
    "missing" in recommendation ? undefined : recommendation,
  );

  async function handlePostureChange(next: Posture) {
    setPostureError(undefined);
    try {
      await setPosture(next);
    } catch {
      setPostureError(POSTURE_CARD_COPY.saveError);
    }
  }

  return (
    <PageContainer>
      <InvestmentsView
        accounts={accounts}
        canUpdateValue={monthBalances.canUpdate}
        holdingSnapshot={holdingSnapshot}
        isLoading={isLoading}
        isSavingPosture={isSavingPosture}
        ledgerFigures={ledgerFigures}
        loadFailed={loadFailed}
        onAddHolding={() => {
          setIsAdding(true);
        }}
        onDeleteHolding={setDeleting}
        onDeleteTrade={setDeletingTrade}
        onEditHolding={setEditing}
        onPostureChange={(next) => void handlePostureChange(next)}
        onRecordTrades={() => {
          setIsRecordingTrades(true);
        }}
        onUpdateHoldingValue={setValueHolding}
        recordedHoldingIds={
          new Set(
            Object.keys(monthBalances.reconciliation?.holdingBalances ?? {}),
          )
        }
        posture={posture}
        postureError={postureError}
        refreshFailed={refreshFailed}
        scheduledDeposits={scheduledDeposits}
        summary={summary}
        tradesThisMonth={tradesInMonth(currentReconciliationMonth(), trades)}
      />

      {isRecordingTrades && (
        <RecordTradesDialog
          holdings={accounts}
          initialRows={initialTradeRows}
          onClose={() => {
            setIsRecordingTrades(false);
          }}
          onSubmit={(rowTrades) => recordTrades(rowTrades, accounts)}
          recommendedAmount={
            "missing" in recommendation
              ? undefined
              : recommendation.recommendedAmount
          }
          today={todayCalendarDay()}
        />
      )}

      {isAdding && (
        <HoldingDialog
          accounts={loadedAccounts}
          onClose={() => {
            newHolding.close();
            setIsAdding(false);
          }}
          onSubmit={newHolding.createOne}
          valuePending={newHolding.valuePending}
        />
      )}

      {editing !== undefined && (
        <HoldingDialog
          accounts={loadedAccounts}
          holding={editing}
          onClose={() => {
            setEditing(undefined);
          }}
          // Writes every field: if another tab has deleted the holding, this
          // restores it whole, where a partial write would leave a record the
          // schema can't parse.
          onSubmit={(data) => updateOne(editing.id, data)}
        />
      )}

      {valueHolding !== undefined && (
        <MonthBalanceDialog
          fields={[
            {
              amount:
                monthBalances.reconciliation?.holdingBalances[valueHolding.id],
              key: "value",
              label: TARGET_ALLOCATION_COPY.valueLabel,
              nonNegative: true,
            },
          ]}
          loadFailed={monthBalances.loadFailed}
          month={monthBalances.month}
          onClose={() => {
            setValueHolding(undefined);
          }}
          onSubmit={(changes, month) =>
            monthBalances.save(month, {
              holdingBalances: Object.fromEntries(
                Object.values(changes).map((amount) => [
                  valueHolding.id,
                  amount,
                ]),
              ),
            })
          }
          title={TARGET_ALLOCATION_COPY.valueDialogTitle({
            isRecorded:
              monthBalances.reconciliation?.holdingBalances[valueHolding.id] !==
              undefined,
            name: valueHolding.name,
          })}
        />
      )}

      {deleting !== undefined && (
        <DeleteHoldingDialog
          holdingName={deleting.name}
          onClose={() => {
            setDeleting(undefined);
          }}
          onConfirm={() => deleteOne(deleting.id)}
        />
      )}

      {deletingTrade !== undefined && (
        <DeleteHistoryEntryDialog
          event={{ kind: "trade", trade: deletingTrade }}
          holdingName={
            accounts.find(({ id }) => id === deletingTrade.holdingId)?.name
          }
          onClose={() => {
            setDeletingTrade(undefined);
          }}
          onConfirm={() => deleteTrade(deletingTrade.id)}
        />
      )}
    </PageContainer>
  );
}
