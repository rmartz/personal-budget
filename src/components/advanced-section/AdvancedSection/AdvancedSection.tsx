"use client";

import { ChevronRight } from "lucide-react";
import { type ReactNode, useId, useState } from "react";

import { ADVANCED_SECTION_COPY } from "@/components/advanced-section/AdvancedSection/AdvancedSection.copy";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

export type AdvancedSectionProps = {
  /** A field inside has an error: the section can't close, so it's seen. */
  hasError: boolean;
  children: ReactNode;
} & (
  | {
      /** A field inside has a value: the section opens, and stays open. */
      hasValue: boolean;
      summary?: undefined;
      summaryNote?: undefined;
    }
  | {
      hasValue?: undefined;
      /** What the fields inside will save, shown while it is collapsed. */
      summary: string;
      /** What to know before saving them, on a line under `summary`. */
      summaryNote?: string;
    }
);

/**
 * A form's "Advanced" settings, collapsed unless one of them has something
 * in it: a ledger's cash cap and starting balances (#1104), a credit card's
 * due day and reserve account. A value opens it, and clearing the value
 * leaves it open; it can still be closed by hand, unless a field in it has
 * an error. An error opens it too, and fixing the error leaves it open.
 *
 * With a `summary` it stays collapsed over its values and says them instead,
 * as the Bill dialog's does (#1349). Its fields stay in the page while
 * hidden, so a half-typed date is kept and can still be refused.
 *
 * A form's add and edit dialogs share it, so the two lay out alike (#1101).
 */
export function AdvancedSection({
  hasValue = false,
  hasError,
  summary,
  summaryNote,
  children,
}: AdvancedSectionProps) {
  const [expanded, setExpanded] = useState(hasValue);
  // Opens as a value arrives, such as a cap loaded or typed.
  const [hadValue, setHadValue] = useState(hasValue);
  if (hasValue !== hadValue) {
    setHadValue(hasValue);
    if (hasValue) setExpanded(true);
  }
  // An error's section stays open as the user fixes it.
  if (hasError && !expanded) setExpanded(true);
  const summaryId = useId();
  const summaryLines = [summary, summaryNote].filter(Boolean);
  const showsSummary = !expanded && summaryLines.length > 0;
  return (
    <Collapsible
      open={expanded}
      onOpenChange={setExpanded}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <CollapsibleTrigger
          aria-describedby={showsSummary ? summaryId : undefined}
          className="group flex w-fit items-center gap-1 rounded-sm text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronRight
            aria-hidden="true"
            className="size-4 transition-transform group-data-[panel-open]:rotate-90"
          />
          {ADVANCED_SECTION_COPY.title}
        </CollapsibleTrigger>
        {!expanded && (
          <NoteSlot className="pl-5 text-xs text-muted-foreground">
            {showsSummary && (
              <div id={summaryId}>
                {summaryLines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            )}
          </NoteSlot>
        )}
      </div>
      <CollapsibleContent
        keepMounted={summary !== undefined}
        className="flex flex-col gap-4"
      >
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
