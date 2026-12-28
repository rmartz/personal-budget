"use client";

import { MoreHorizontal } from "lucide-react";

import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import {
  DropdownMenuItem,
  DropdownMenuPopup,
  DropdownMenuPortal,
  DropdownMenuPositioner,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export interface SavingsGoalActionsMenuProps {
  onDeleteMenuClick: () => void;
  /** Holds the menu open or closed; leave it out to let the trigger decide. */
  open?: boolean;
  /** Classes for the ⋯ button, such as to hide it on touch screens. */
  triggerClassName?: string;
}

/**
 * A goal or budget row's ⋯ menu, which keeps the goals table's pinned
 * actions column narrow (#826). Rows reorder by dragging their handle
 * (#1171), so it holds just Delete.
 */
export function SavingsGoalActionsMenu({
  onDeleteMenuClick,
  open,
  triggerClassName,
}: SavingsGoalActionsMenuProps) {
  return (
    <DropdownMenuRoot open={open}>
      <DropdownMenuTrigger
        aria-label={SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel}
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-md hover:bg-muted",
          triggerClassName,
        )}
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuPortal>
        <DropdownMenuPositioner align="end">
          {/* Hand focus back to the ⋯ button only after a keyboard close. A
              focused button keeps the row's actions shown, and after a click
              outside they should hide like any hover-out (#826 UAT). */}
          <DropdownMenuPopup
            finalFocus={(closeType) => closeType === "keyboard"}
          >
            <DropdownMenuItem
              className="text-destructive hover:bg-destructive/10 data-[highlighted]:bg-destructive/10"
              onClick={onDeleteMenuClick}
            >
              {SAVINGS_GOAL_LIST_ITEM_COPY.deleteMenuLabel}
            </DropdownMenuItem>
          </DropdownMenuPopup>
        </DropdownMenuPositioner>
      </DropdownMenuPortal>
    </DropdownMenuRoot>
  );
}
