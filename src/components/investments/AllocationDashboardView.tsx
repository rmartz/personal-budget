"use client";

import { Bar } from "@/components/ui/bar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import { validateAllocationRatios } from "@/lib/reconciliation/allocation-validation";
import type {
  CurrentAllocation,
  CurrentShare,
} from "@/lib/reconciliation/current-allocation";
import { formatReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

import { TARGET_ALLOCATION_COPY } from "./copy";

export interface AllocationDashboardViewProps {
  accounts: InvestmentAccount[];
  /** Each holding's current share; undefined until a month is saved. */
  allocation?: CurrentAllocation;
  onAdd: () => void;
  onDelete: (account: InvestmentAccount) => void;
  onEdit: (account: InvestmentAccount) => void;
}

export function AllocationDashboardView({
  accounts,
  allocation,
  onAdd,
  onDelete,
  onEdit,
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
            {TARGET_ALLOCATION_COPY.currentSource(month)}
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
              month={month}
              onDelete={onDelete}
              onEdit={onEdit}
              share={allocation?.shares[account.id]}
            />
          ))
        )}

        {accounts.length > 0 && !validateAllocationRatios(accounts) && (
          <p className="text-sm text-muted-foreground">
            {TARGET_ALLOCATION_COPY.totalNotFull(totalPercent)}
          </p>
        )}

        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={onAdd}
        >
          {TARGET_ALLOCATION_COPY.addButton}
        </Button>
      </CardContent>
    </Card>
  );
}

interface AllocationRowProps {
  account: InvestmentAccount;
  /** The month the current shares come from; undefined when there are none. */
  month: string | undefined;
  onDelete: (account: InvestmentAccount) => void;
  onEdit: (account: InvestmentAccount) => void;
  share: CurrentShare | undefined;
}

function AllocationRow({
  account,
  month,
  onDelete,
  onEdit,
  share,
}: AllocationRowProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="min-w-0 font-medium break-words">{account.name}</span>
        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground">
            {account.targetPercent}%
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={TARGET_ALLOCATION_COPY.editLabel(account.name)}
            onClick={() => {
              onEdit(account);
            }}
          >
            {TARGET_ALLOCATION_COPY.editButton}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={TARGET_ALLOCATION_COPY.deleteLabel(account.name)}
            onClick={() => {
              onDelete(account);
            }}
          >
            {TARGET_ALLOCATION_COPY.deleteButton}
          </Button>
        </div>
      </div>
      {share === undefined ? (
        <Bar
          value={account.targetPercent}
          aria-label={TARGET_ALLOCATION_COPY.barLabel(account.name)}
        />
      ) : (
        <Bar
          value={share.percent}
          marker={account.targetPercent}
          aria-label={TARGET_ALLOCATION_COPY.currentBarLabel(account.name)}
        />
      )}
      {month !== undefined && (
        <p className="text-xs text-muted-foreground">
          {share === undefined
            ? TARGET_ALLOCATION_COPY.noBalance(month)
            : TARGET_ALLOCATION_COPY.current(share.percent, share.deviation)}
        </p>
      )}
    </div>
  );
}
