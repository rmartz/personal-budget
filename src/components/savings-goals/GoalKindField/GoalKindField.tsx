"use client";

import { useId } from "react";

import { GOAL_KIND_FIELD_COPY as COPY } from "@/components/savings-goals/GoalKindField/GoalKindField.copy";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { SavingsGoalKind } from "@/lib/firebase/schema/savings-goals";
import { cn } from "@/lib/utils";

export interface GoalKindFieldProps {
  value: SavingsGoalKind;
  onChange: (kind: SavingsGoalKind) => void;
  /** The kind is saving: presses wait for it. */
  saving?: boolean;
}

/**
 * Whether a goal is paid for in one purchase or several. Show it only while
 * the goal can still take either kind (`canSwitchGoalKind`): once it has a
 * purchase, or as a budget, its kind is settled.
 */
export function GoalKindField({
  value,
  onChange,
  saving = false,
}: GoalKindFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;

  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-sm leading-none font-medium">
        {COPY.label}
      </span>
      <ToggleGroup
        aria-labelledby={labelId}
        aria-describedby={hintId}
        aria-busy={saving || undefined}
        className={cn(saving && "opacity-60")}
        value={[value]}
        onValueChange={([kind]) => {
          // Pressing the kind already chosen would leave none: keep it.
          if (saving || (kind !== "single" && kind !== "multi")) return;
          onChange(kind);
        }}
      >
        {/* While saving, the items stay focusable but say they are unavailable. */}
        <ToggleGroupItem value="single" aria-disabled={saving || undefined}>
          {COPY.singleOption}
        </ToggleGroupItem>
        <ToggleGroupItem value="multi" aria-disabled={saving || undefined}>
          {COPY.multiOption}
        </ToggleGroupItem>
      </ToggleGroup>
      <p id={hintId} className="text-xs text-muted-foreground">
        {value === "multi" ? COPY.multiHint : COPY.singleHint}
      </p>
    </div>
  );
}
