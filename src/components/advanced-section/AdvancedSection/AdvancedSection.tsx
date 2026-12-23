"use client";

import { ChevronRight } from "lucide-react";
import { type ReactNode, useState } from "react";

import { ADVANCED_SECTION_COPY } from "@/components/advanced-section/AdvancedSection/AdvancedSection.copy";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

export interface AdvancedSectionProps {
  /** A field inside has a value: the section opens, and stays open. */
  hasValue: boolean;
  /** A field inside has an error: the section can't close, so it's seen. */
  hasError: boolean;
  children: ReactNode;
}

/**
 * A form's "Advanced" settings, collapsed unless one of them has something
 * in it: a ledger's cash cap and starting balances (#1104), a credit card's
 * paying and reserve accounts. A value opens it, and clearing the value
 * leaves it open; it can still be closed by hand, unless a field in it has
 * an error. A form's add and edit dialogs share it, so the two lay out
 * alike (#1101).
 */
export function AdvancedSection({
  hasValue,
  hasError,
  children,
}: AdvancedSectionProps) {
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
        {ADVANCED_SECTION_COPY.title}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-4">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
