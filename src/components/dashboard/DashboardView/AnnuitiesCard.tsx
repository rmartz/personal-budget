"use client";

import { APP_SHELL_COPY } from "@/components/app-shell/copy";
import {
  DashboardCard,
  type DashboardCardStatus,
} from "@/components/dashboard/DashboardCard";
import { DASHBOARD_VIEW_COPY as COPY } from "@/components/dashboard/DashboardView/DashboardView.copy";
import {
  type AnnuityForTotals,
  summarizeActiveAnnuities,
} from "@/lib/annuity-totals";
import { currencyFormatter } from "@/lib/formatters";

export interface AnnuitiesCardProps {
  annuities: AnnuityForTotals[];
  status: DashboardCardStatus;
}

/**
 * What the annuities still being paid come to each month. The dashboard leaves
 * this card out for someone with no annuities, who can't create one.
 */
export function AnnuitiesCard({ annuities, status }: AnnuitiesCardProps) {
  const active = summarizeActiveAnnuities(annuities, new Date());

  return (
    <DashboardCard
      detail={COPY.annuitiesActive(active.count)}
      figure={COPY.annuitiesMonthly(
        currencyFormatter.format(active.monthlyTotal),
      )}
      href="/annuities"
      status={status}
      title={APP_SHELL_COPY.linkAnnuities}
    />
  );
}
