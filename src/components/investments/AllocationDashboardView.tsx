"use client";

import { AllocationRow } from "@/components/investments/AllocationRow";
import { TARGET_ALLOCATION_COPY } from "@/components/investments/copy";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import { validateAllocationRatios } from "@/lib/reconciliation/allocation-validation";
import type { CurrentAllocation } from "@/lib/reconciliation/current-allocation";
import { formatReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

export interface AllocationDashboardViewProps {
  accounts: InvestmentAccount[];
  /** Each holding's current share; undefined until a month is saved. */
  allocation?: CurrentAllocation;
  /** This month's stored values are loaded, for Update value. */
  canUpdateValue?: boolean;
  onDelete: (account: InvestmentAccount) => void;
  onEdit: (account: InvestmentAccount) => void;
  onUpdateValue: (account: InvestmentAccount) => void;
  /** The holdings with a value recorded this month. */
  recordedHoldingIds?: ReadonlySet<string>;
}

export function AllocationDashboardView({
  accounts,
  allocation,
  canUpdateValue = false,
  onDelete,
  onEdit,
  onUpdateValue,
  recordedHoldingIds,
}: AllocationDashboardViewProps) {
  const totalPercent =
    Math.round(accounts.reduce((sum, a) => sum + a.targetPercent, 0) * 100) /
    100;
  const month = allocation && formatReconciliationMonth(allocation.month);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">
          {month === undefined
            ? TARGET_ALLOCATION_COPY.title
            : TARGET_ALLOCATION_COPY.titleWithCurrent}
        </CardTitle>
        {month !== undefined && (
          <CardDescription>
            {allocation?.complete === false
              ? TARGET_ALLOCATION_COPY.currentSourcePartial(month)
              : TARGET_ALLOCATION_COPY.currentSource(month)}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {TARGET_ALLOCATION_COPY.noHoldings}
          </p>
        ) : (
          accounts.map((account) => (
            <AllocationRow
              key={account.id}
              account={account}
              canUpdateValue={canUpdateValue}
              isValueRecorded={recordedHoldingIds?.has(account.id) ?? false}
              compareWithTarget={allocation?.complete ?? false}
              month={month}
              onDelete={onDelete}
              onEdit={onEdit}
              onUpdateValue={onUpdateValue}
              share={allocation?.shares[account.id]}
            />
          ))
        )}

        {accounts.length > 0 && !validateAllocationRatios(accounts) && (
          <p className="text-sm text-muted-foreground">
            {TARGET_ALLOCATION_COPY.totalNotFull(totalPercent)}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
