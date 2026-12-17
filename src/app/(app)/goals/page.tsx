"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { GoalsListView } from "@/components/goals";
import { useAllFundedSavingsGoals } from "@/hooks/use-all-funded-savings-goals";
import { useAuth } from "@/hooks/use-auth";
import { useLedgers } from "@/hooks/use-ledgers";

// useSearchParams needs a Suspense boundary above it.
export default function GoalsPage() {
  return (
    <Suspense>
      <GoalsContent />
    </Suspense>
  );
}

function GoalsContent() {
  // `/goals?ledger=<id>` shows one ledger's goals (#869).
  const ledgerFilter = useSearchParams().get("ledger") ?? undefined;
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const {
    goals,
    isLoading: goalsLoading,
    error: goalsError,
  } = useAllFundedSavingsGoals(uid);
  const { ledgers } = useLedgers(uid);

  if (authLoading || !user) {
    return null;
  }

  const ledgerNames = Object.fromEntries(
    ledgers.map((ledger) => [ledger.id, ledger.name]),
  );
  const ledgerCashCaps = Object.fromEntries(
    ledgers.flatMap((ledger) =>
      ledger.cashCap === undefined ? [] : [[ledger.id, ledger.cashCap]],
    ),
  );

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <GoalsListView
        goals={goals}
        ledgerCashCaps={ledgerCashCaps}
        ledgerNames={ledgerNames}
        isLoading={goalsLoading}
        error={goalsError}
        ledgerFilter={ledgerFilter}
      />
    </div>
  );
}
