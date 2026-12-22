"use client";

import { ChevronRight } from "lucide-react";
import { type ReactNode, useState } from "react";

import { LEDGER_ADVANCED_SECTION_COPY } from "@/components/ledgers/LedgerAdvancedSection/LedgerAdvancedSection.copy";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

export interface LedgerAdvancedSectionProps {
  /** A field inside has a value: the section opens, and stays open. */
  hasValue: boolean;
  /** A field inside has an error: the section can't close, so it's seen. */
  hasError: boolean;
  children: ReactNode;
}

/**
 * A ledger form's "Advanced" settings (#1104), the cash cap and starting
 * balances, collapsed unless one of them has something in it. A value
 * opens it, and clearing the value leaves it open; it can still be closed
 * by hand, unless a field in it has an error. New ledger and Edit ledger
 * share it, so the two lay out alike (#1101).
 */
export function LedgerAdvancedSection({
  hasValue,
  hasError,
  children,
}: LedgerAdvancedSectionProps) {
  const [expanded, setExpanded] = useState(hasValue);
  // Opens as a value arrives, such as a cap loaded or typed.
  const [hadValue, setHadValue] = useState(hasValue);
  if (hasValue !== hadValue) {
    setHadValue(hasValue);
    if (hasValue) setExpanded(true);
  }
  const open = hasError || expanded;
  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => {
        setExpanded(next);
      }}
      className="flex flex-col gap-4"
    >
      <CollapsibleTrigger className="group flex w-fit items-center gap-1 rounded-sm text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronRight
          aria-hidden="true"
          className="size-4 transition-transform group-data-[panel-open]:rotate-90"
        />
        {LEDGER_ADVANCED_SECTION_COPY.title}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-4">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
