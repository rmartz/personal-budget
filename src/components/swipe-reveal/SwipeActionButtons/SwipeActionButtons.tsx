"use client";

import { cn } from "@/lib/utils";

/** One button a swipe reveals. */
export interface SwipeRevealAction {
  label: string;
  onSelect: () => void;
  /** `"destructive"` for an action such as Delete. */
  tone?: "destructive" | "neutral";
}

export interface SwipeActionButtonsProps {
  actions: readonly SwipeRevealAction[];
  /** Closes the row: using an action does that first. */
  onClose: () => void;
}

/**
 * The full-height buttons a swiped row reveals, for `SwipeReveal` and
 * `SwipeRevealRow`. They are a pointer shortcut, out of the tab order: the
 * element holding them hides them from screen readers, which reach the same
 * actions through the row's own controls.
 */
export function SwipeActionButtons({
  actions,
  onClose,
}: SwipeActionButtonsProps) {
  return actions.map(({ label, onSelect, tone = "neutral" }) => (
    <button
      key={label}
      type="button"
      tabIndex={-1}
      className={cn(
        "flex w-20 items-center justify-center text-sm font-medium",
        tone === "destructive"
          ? "bg-destructive text-white"
          : "bg-muted text-foreground",
      )}
      onClick={() => {
        onClose();
        onSelect();
      }}
    >
      {label}
    </button>
  ));
}
