"use client";

import { APP_SHELL_COPY } from "@/components/app-shell/copy";
import {
  DashboardCard,
  type DashboardCardStatus,
} from "@/components/dashboard/DashboardCard";
import { DASHBOARD_VIEW_COPY as COPY } from "@/components/dashboard/DashboardView/DashboardView.copy";

export interface BillsCardProps {
  count: number;
  status: DashboardCardStatus;
}

/** How many Bills there are. */
export function BillsCard({ count, status }: BillsCardProps) {
  return (
    <DashboardCard
      detail={count === 0 ? COPY.noBills : undefined}
      figure={count === 0 ? undefined : COPY.billCount({ count })}
      href="/bills"
      status={status}
      title={APP_SHELL_COPY.linkBills}
    />
  );
}
