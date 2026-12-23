import Link from "next/link";

import { PageContainer } from "@/components/app-shell/PageContainer";
import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { InfoTooltip } from "@/components/info-tooltip";
import { HOLDING_DETAIL_VIEW_COPY as COPY } from "@/components/investments/HoldingDetailView/HoldingDetailView.copy";
import { HoldingHistoryTable } from "@/components/investments/HoldingDetailView/HoldingHistoryTable";
import { SectionHeader } from "@/components/section-header/SectionHeader";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCalendarDay } from "@/lib/dates";
import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import { formatCurrency } from "@/lib/formatters";
import type { HoldingHistoryRow } from "@/lib/investment-trades/holding-history";

/** A holding's value now: entered this month, or estimated since `since`. */
export interface CurrentHoldingValue {
  amount: number;
  /** The day of the entered value an estimate starts from. */
  since?: string;
}

export interface HoldingDetailViewProps {
  /** A save or delete failed. */
  actionError?: string;
  /** Undefined when no value has been entered to start from. */
  currentValue: CurrentHoldingValue | undefined;
  /** The holdings, trades or values failed to load. */
  hasError?: boolean;
  history: HoldingHistoryRow[];
  /** Undefined while loading, after a failed load, or when none has the ID. */
  holding: InvestmentAccount | undefined;
  /** A save or delete is under way. */
  isBusy?: boolean;
  isLoading?: boolean;
  onDeleteTrade: (trade: InvestmentTrade) => void;
  onDeleteValue: (entry: HoldingValue) => void;
  onEditTrade: (trade: InvestmentTrade) => void;
  onRecordValue: () => void;
}

/** One holding (#1080): its value now, and its values and trades over time. */
export function HoldingDetailView({
  actionError,
  currentValue,
  hasError = false,
  history,
  holding,
  isBusy = false,
  isLoading = false,
  onDeleteTrade,
  onDeleteValue,
  onEditTrade,
  onRecordValue,
}: HoldingDetailViewProps) {
  return (
    <PageContainer>
      <PageBreadcrumb
        ancestors={[{ href: "/investments", label: COPY.breadcrumbParent }]}
        current={holding?.name}
      />

      {holding !== undefined && (
        <div className="mt-4 flex flex-col gap-6">
          <SectionHeader
            actions={
              <Button type="button" disabled={isBusy} onClick={onRecordValue}>
                {COPY.recordValueButton}
              </Button>
            }
          >
            <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">
              {holding.name}
            </h1>
          </SectionHeader>

          <Card className="flex flex-col gap-1 p-4">
            <h2 className="text-sm text-muted-foreground">
              {COPY.currentValueHeading}
            </h2>
            {currentValue === undefined ? (
              <p className="text-sm">{COPY.noValue}</p>
            ) : (
              <p className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums">
                  {formatCurrency(currentValue.amount)}
                </span>
                {currentValue.since !== undefined && (
                  <InfoTooltip
                    className="text-xs text-muted-foreground"
                    label={COPY.estimatedHint({
                      since: formatCalendarDay(currentValue.since),
                    })}
                  >
                    {COPY.estimatedMarker}
                  </InfoTooltip>
                )}
              </p>
            )}
          </Card>

          {actionError !== undefined && (
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
          )}

          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">{COPY.historyHeading}</h2>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {COPY.historyEmpty}
              </p>
            ) : (
              <HoldingHistoryTable
                disabled={isBusy}
                onDeleteTrade={onDeleteTrade}
                onDeleteValue={onDeleteValue}
                onEditTrade={onEditTrade}
                rows={history}
              />
            )}
          </section>
        </div>
      )}

      {holding === undefined && hasError && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {COPY.loadError}
        </p>
      )}

      {holding === undefined && !hasError && isLoading && (
        <p className="mt-4 text-sm text-muted-foreground">{COPY.loading}</p>
      )}

      {holding === undefined && !hasError && !isLoading && (
        <Card className="mx-auto mt-4 flex w-full max-w-md flex-col items-center gap-4 p-8 text-center">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              {COPY.notFoundTitle}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {COPY.notFoundDescription}
            </p>
          </div>
          <Link href="/investments" className={buttonVariants()}>
            {COPY.backLink}
          </Link>
        </Card>
      )}
    </PageContainer>
  );
}
