"use client";

import { TriangleAlert } from "lucide-react";

import { AllocationRow } from "@/components/investments/AllocationRow";
import { TARGET_ALLOCATION_COPY } from "@/components/investments/copy";
import { useSwipeOpenRow } from "@/components/swipe-reveal/SwipeReveal";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import {
  normalizeTargets,
  targetPercentTotal,
  validateAllocationRatios,
} from "@/lib/reconciliation/allocation-validation";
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
  const totalPercent = Math.round(targetPercentTotal(accounts) * 100) / 100;
  // Targets that don't total 100% count as their shares of the total (#1138).
  const shares = normalizeTargets(accounts);
  const swipeRow = useSwipeOpenRow();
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
      {/* No side padding: each row's swipe runs to the card's edges, and
          the rows and notes pad themselves. */}
      <CardContent className="flex flex-col gap-3 px-0">
        {accounts.length === 0 ? (
          <p className="px-6 text-sm text-muted-foreground">
            {TARGET_ALLOCATION_COPY.noHoldings}
          </p>
        ) : (
          // The rows touch, so their alternate shade has no gaps.
          <div>
            {accounts.map((account, i) => (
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
                swipe={swipeRow(account.id)}
                targetShare={shares[i]?.targetPercent ?? account.targetPercent}
              />
            ))}
          </div>
        )}

        {accounts.length > 0 && !validateAllocationRatios(accounts) && (
          <p
            role="status"
            className="flex items-start gap-1.5 px-6 text-sm text-amber-700 dark:text-amber-400"
          >
            <TriangleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <span>
              {totalPercent > 0
                ? TARGET_ALLOCATION_COPY.totalNotFull({ total: totalPercent })
                : TARGET_ALLOCATION_COPY.totalZero}
            </span>
          </p>
        )}
      </CardContent>
    </Card>
  );
}
