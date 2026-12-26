import type { SwipeRevealAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal";
import { SWIPE_REVEAL_COPY } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal.copy";

export interface EditDeleteActionsOptions {
  /** Leave it out for a row that can't be edited. */
  onEdit?: (() => void) | undefined;
  /** Leave it out for a row that can't be deleted. */
  onDelete?: (() => void) | undefined;
}

/**
 * A row's Edit and Delete as swipe actions, so every list labels and colours
 * them alike: Edit first, then Delete in the destructive colour. Delete
 * should open the row's confirmation, as its button does.
 */
export function editDeleteActions({
  onEdit,
  onDelete,
}: EditDeleteActionsOptions): SwipeRevealAction[] {
  return [
    ...(onEdit === undefined
      ? []
      : [{ label: SWIPE_REVEAL_COPY.editAction, onSelect: onEdit }]),
    ...(onDelete === undefined
      ? []
      : [
          {
            label: SWIPE_REVEAL_COPY.deleteAction,
            onSelect: onDelete,
            tone: "destructive" as const,
          },
        ]),
  ];
}
