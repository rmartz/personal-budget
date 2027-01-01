"use client";

import { useMemo, useState } from "react";

import { AddBillDialog } from "@/components/bills/AddBillDialog";
import { ReconcileView } from "@/components/reconcile/ReconcileView";
import { useAuth } from "@/hooks/use-auth";
import { useBillAmountEdits } from "@/hooks/use-bill-amount-edits";
import { useCloseEndedMonths } from "@/hooks/use-close-ended-months";
import { useLedgers } from "@/hooks/use-ledgers";
import { usePastMonthValues } from "@/hooks/use-past-month-values";
import { usePostedThroughDay } from "@/hooks/use-posted-through-day";
import { useReconcileMonth } from "@/hooks/use-reconcile-month";
import { useReconciliation } from "@/hooks/use-reconciliation";
import { useReconciliationInputs } from "@/hooks/use-reconciliation-inputs";
import { hasIsoMonthEndedEverywhere } from "@/lib/dates";
import { saveStatusWithBills } from "@/lib/reconciliation/input-draft-status";
import { latestReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

// One route serves /reconcile and /reconcile/YYYY/MM. Months are stepped through
// with `history.pushState` (`useReconcileMonth`), because a real navigation would
// load the page anew and lose edits that failed to save.
export default function ReconcilePage() {
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  // When the Add Bill dialog opened, while it is open.
  const [addingBillSince, setAddingBillSince] = useState<Date>();
  const { ledgers } = useLedgers(uid);
  const { month, setMonth } = useReconcileMonth();
  const billEdits = useBillAmountEdits(uid, month);
  const inputs = useReconciliationInputs(uid, month);
  const { shown } = inputs;
  const entries = useMemo(
    () => ({
      accountBalances: shown.accountBalances,
      alreadyInvestedThisMonth: shown.alreadyInvested ?? 0,
      cardBalances: shown.cardBalances,
      holdingBalances: shown.holdingBalances,
      paidBillPayments: shown.paidBillPayments,
    }),
    [shown],
  );
  const reconciliation = useReconciliation(
    uid,
    month,
    entries,
    inputs.enteredAt,
  );
  const today = usePostedThroughDay();
  const pastMonth = usePastMonthValues(uid, month);
  const hasEnded = hasIsoMonthEndedEverywhere(month, new Date());
  const hasClosed = inputs.closed !== undefined || inputs.closedUnreadable;
  // An ended month with inputs waits for its `closed` snapshot, unless the
  // server says it is still open.
  const awaitsClose = hasEnded && inputs.hasRecord && !hasClosed;
  const closing = useCloseEndedMonths(uid, awaitsClose ? month : undefined);
  const isClosing = awaitsClose && !closing.stillOpen && !closing.failed;
  // The server refused an edit: the month has ended, whatever this clock says.
  const isMonthOver =
    hasClosed || inputs.isRefused || (hasEnded && !closing.stillOpen);
  // It ended with inputs, but the server couldn't close it, so there is no
  // snapshot to show.
  const isUnshowable =
    inputs.closedUnreadable ||
    (!hasClosed && inputs.hasRecord && (closing.failed || inputs.isRefused));

  if (authLoading || !user) return null;

  return (
    <>
      <ReconcileView
        accountBalances={shown.accountBalances}
        accounts={reconciliation.accounts}
        balanceDays={inputs.enteredAt.cashDays}
        bills={{
          bills: reconciliation.bills,
          nearbyBills: reconciliation.nearbyBills,
          editedAmounts: billEdits.amounts,
          onAmountChange: billEdits.setAmount,
          onLeave: billEdits.leave,
          onPaidChange: inputs.setBillPaid,
          onRetry: billEdits.retry,
          saves: billEdits.saves,
        }}
        cardBalances={shown.cardBalances}
        cardPayments={reconciliation.cardPayments}
        cardReserves={reconciliation.cardReserves}
        cards={reconciliation.cards}
        closedMonth={inputs.closed}
        isUnshowable={isUnshowable}
        fieldSaves={inputs.fieldSaves}
        onRetrySave={inputs.retry}
        hasError={
          reconciliation.error !== undefined ||
          inputs.error !== undefined ||
          (isClosing && closing.error !== undefined)
        }
        hasNoLedgers={reconciliation.hasNoLedgers}
        hasUnreadableHolding={reconciliation.hasUnreadableHolding}
        holdingBalances={shown.holdingBalances}
        holdingEstimates={reconciliation.holdingEstimates}
        holdings={reconciliation.holdings}
        isLoading={
          reconciliation.isLoading ||
          !inputs.isLoaded ||
          isClosing ||
          pastMonth.isLoading
        }
        isMonthOver={isMonthOver}
        latestMonth={latestReconciliationMonth()}
        month={month}
        onAccountBalanceChange={(accountId, balance) => {
          inputs.setAmount("accountBalances", accountId, balance);
        }}
        onAccountBalanceReenter={inputs.reenterAccountBalance}
        onCardBalancesChange={inputs.setCardBalances}
        onHoldingBalanceChange={(holdingId, balance) => {
          inputs.setAmount("holdingBalances", holdingId, balance);
        }}
        onInputsBlur={inputs.flush}
        onMonthChange={(nextMonth) => {
          inputs.flushAll();
          setMonth(nextMonth);
        }}
        onNewBill={
          ledgers.length > 0
            ? () => {
                setAddingBillSince(new Date());
              }
            : undefined
        }
        outcome={reconciliation.outcome}
        pastMonth={pastMonth.values}
        posture={reconciliation.posture}
        refreshFailed={reconciliation.refreshFailed}
        saveStatus={{
          status: saveStatusWithBills(
            inputs.saveStatus,
            Object.values(billEdits.saves),
          ),
          updatedAt: inputs.updatedAt,
        }}
        today={today}
      />
      {addingBillSince !== undefined && (
        <AddBillDialog
          accounts={reconciliation.loadedAccounts}
          cards={reconciliation.loadedCards}
          ledgers={ledgers}
          onClose={() => {
            setAddingBillSince(undefined);
          }}
          openedAt={addingBillSince}
          uid={uid}
        />
      )}
    </>
  );
}
