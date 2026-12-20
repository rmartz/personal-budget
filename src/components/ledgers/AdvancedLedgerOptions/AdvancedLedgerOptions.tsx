"use client";

import { ChevronRight } from "lucide-react";

import { ADVANCED_LEDGER_OPTIONS_COPY } from "@/components/ledgers/AdvancedLedgerOptions/AdvancedLedgerOptions.copy";
import { Button } from "@/components/ui/button";

export interface AdvancedLedgerOptionsProps {
  onNewLedger: () => void;
}

/** The Ledgers page's collapsed section for what most users don't need. */
export function AdvancedLedgerOptions({
  onNewLedger,
}: AdvancedLedgerOptionsProps) {
  return (
    <details className="group">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md py-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden="true"
          className="size-4 transition-transform group-open:rotate-90"
        />
        {ADVANCED_LEDGER_OPTIONS_COPY.title}
      </summary>
      <div className="mt-2 flex flex-col items-start gap-4 rounded-md border p-4">
        <p className="text-sm text-muted-foreground">
          {ADVANCED_LEDGER_OPTIONS_COPY.description}
        </p>
        <Button variant="outline" onClick={onNewLedger}>
          {ADVANCED_LEDGER_OPTIONS_COPY.newLedgerButton}
        </Button>
      </div>
    </details>
  );
}
