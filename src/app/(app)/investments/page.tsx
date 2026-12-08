"use client";

import { InvestmentsView } from "@/components/investments";
import { useAuth } from "@/hooks/use-auth";
import { useInvestmentsSummary } from "@/hooks/use-investments-summary";

export default function InvestmentsPage() {
  const { user, loading: authLoading } = useAuth();
  const { accounts, error, isLoading, ledgerFigures, posture, summary } =
    useInvestmentsSummary(user?.uid ?? "");

  if (authLoading || !user) {
    return null;
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <InvestmentsView
        accounts={accounts}
        isLoading={isLoading}
        ledgerFigures={ledgerFigures}
        loadFailed={error !== undefined}
        posture={posture}
        summary={summary}
      />
    </div>
  );
}
