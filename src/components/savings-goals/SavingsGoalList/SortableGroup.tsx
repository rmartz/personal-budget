"use client";

import {
  type Announcements,
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  type Modifier,
  PointerSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { type ReactNode, useEffect, useId, useRef } from "react";

import { SAVINGS_GOAL_LIST_COPY as COPY } from "@/components/savings-goals/copy";
import type { RowDrag } from "@/components/savings-goals/row-drag";
import { SortableRow } from "@/components/savings-goals/SavingsGoalList/SortableRow";

/** A row of a group, as dragging names it. */
export interface SortableItem {
  id: string;
  name: string;
}

interface SortableGroupProps<T extends SortableItem> {
  /** The rows shown, in order. */
  items: T[];
  /**
   * The whole group's ids in order, which a drag saves. More of it may exist
   * than are shown: goals past the ledger page's top ones (#869), or the Bills
   * among the budgets, on another tab (#1346).
   */
  groupIds: string[];
  /**
   * The ids a row's announced place counts, when not the whole group's, so it
   * matches the row's number (#1346).
   */
  placeIds?: string[];
  /** A move is still saving: no row can be picked up (#864). */
  disabled: boolean;
  /** A row was dropped in a new place: the group's ids in their new order. */
  onMove: (movedId: string, order: string[]) => void;
  renderRow: (item: T, drag: RowDrag) => ReactNode;
}

// Rows only move up and down.
const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/**
 * One group of a ledger's list, budgets or goals (#1064), as its own
 * `<tbody>`, whose rows can be dragged to any place within it and never into
 * the other group (#1171). A drag starts from a row's handle: with a mouse
 * or a finger, or from the keyboard with Space or Enter, then the arrow
 * keys. Each step is announced to screen readers, and the handle keeps focus
 * once the row is dropped (#857).
 */
export function SortableGroup<T extends SortableItem>({
  items,
  groupIds,
  placeIds = groupIds,
  disabled,
  onMove,
  renderRow,
}: SortableGroupProps<T>) {
  const sensors = useSensors(
    // A few pixels' travel first, so a click on the handle is just a click.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const contextId = useId();
  const refocusIdRef = useRef<string>(undefined);
  const ids = items.map((item) => item.id);
  const nameOf = (id: UniqueIdentifier) =>
    items.find((item) => item.id === id)?.name ?? "";
  const placeOf = (id: UniqueIdentifier) =>
    COPY.place({
      count: placeIds.length,
      position: placeIds.indexOf(String(id)) + 1,
    });
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      COPY.announcePickedUp({
        name: nameOf(active.id),
        place: placeOf(active.id),
      }),
    onDragOver: ({ active, over }) =>
      over === null
        ? undefined
        : COPY.announceMoved({
            name: nameOf(active.id),
            place: placeOf(over.id),
          }),
    onDragEnd: ({ active, over }) =>
      COPY.announceDropped({
        name: nameOf(active.id),
        place: placeOf(over?.id ?? active.id),
      }),
    onDragCancel: ({ active }) =>
      COPY.announceCancelled({
        name: nameOf(active.id),
        place: placeOf(active.id),
      }),
  };

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (over === null || over.id === active.id) return;
    const from = groupIds.indexOf(String(active.id));
    const to = groupIds.indexOf(String(over.id));
    if (from === -1 || to === -1) return;
    const movedId = String(active.id);
    refocusIdRef.current = movedId;
    onMove(movedId, arrayMove(groupIds, from, to));
  }

  // Moving the focused row in the page blurs its handle, as does moving it
  // back when the save is refused, so hand focus back to it each time the
  // rows move, until the save settles (#857). Focus the user put elsewhere
  // stays there.
  const orderKey = ids.join(" ");
  useEffect(() => {
    const movedId = refocusIdRef.current;
    if (movedId === undefined) return;
    const focused = document.activeElement;
    if (focused === null || focused === document.body) {
      document
        .querySelector<HTMLElement>(
          `[data-reorder-handle="${CSS.escape(movedId)}"]`,
        )
        ?.focus();
    }
    if (!disabled) refocusIdRef.current = undefined;
  }, [orderKey, disabled]);

  return (
    <DndContext
      // A stable id for its aria-describedby, the same on server and client.
      id={contextId}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[vertical]}
      accessibility={{
        announcements,
        // Its live region and instructions are <div>s, which can't sit in a
        // table. On the server it renders nothing, so it needs no container.
        container: typeof document === "undefined" ? undefined : document.body,
        screenReaderInstructions: { draggable: COPY.dragInstructions },
      }}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={ids}
        strategy={verticalListSortingStrategy}
        disabled={disabled}
      >
        {/* Each group's last row drops its border, so the goals draw the
            line between the two groups. */}
        <tbody className="border-t first-of-type:border-t-0">
          {items.map((item) => (
            <SortableRow
              key={item.id}
              id={item.id}
              name={item.name}
              disabled={disabled}
            >
              {(drag) => renderRow(item, drag)}
            </SortableRow>
          ))}
        </tbody>
      </SortableContext>
    </DndContext>
  );
}
