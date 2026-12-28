"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import type { ReactNode } from "react";

import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals/copy";
import type { RowDrag } from "@/components/savings-goals/row-drag";
import { NO_SWIPE_PROPS } from "@/components/swipe-reveal/SwipeReveal";
import { cn } from "@/lib/utils";

interface SortableRowProps {
  id: string;
  name: string;
  /** Another move is still saving: the row can't be picked up (#864). */
  disabled: boolean;
  children: (drag: RowDrag) => ReactNode;
}

/**
 * One row of a `SortableGroup`: its drag handle, and where the row sits while
 * it or another row is dragged (#1171). Only the handle starts a drag, so a
 * touch elsewhere on the row still scrolls the page or opens the goal.
 */
export function SortableRow({
  id,
  name,
  disabled,
  children,
}: SortableRowProps) {
  const {
    attributes,
    isDragging,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ disabled, id });

  return children({
    setRowRef: setNodeRef,
    isDragging,
    rowStyle: {
      transform: CSS.Translate.toString(transform),
      transition,
    },
    handle: (
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={SAVINGS_GOAL_LIST_COPY.dragHandleLabel({ name })}
        data-reorder-handle={id}
        // A drag from the handle reorders the row, never swipes it.
        {...NO_SWIPE_PROPS}
        className={cn(
          // touch-none: a drag from the handle moves the row, not the page.
          "inline-flex size-8 touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
          disabled ? "cursor-not-allowed opacity-50" : "cursor-grab",
          isDragging && "cursor-grabbing",
        )}
      >
        <GripVertical aria-hidden="true" className="size-4" />
      </button>
    ),
  });
}
