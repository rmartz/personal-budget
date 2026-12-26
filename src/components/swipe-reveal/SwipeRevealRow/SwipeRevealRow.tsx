"use client";

import type { ComponentProps, CSSProperties, Ref } from "react";
import { useEffect, useRef } from "react";

import {
  SwipeActionButtons,
  type SwipeRevealAction,
} from "@/components/swipe-reveal/SwipeActionButtons";
import { useSwipeGesture } from "@/components/swipe-reveal/SwipeReveal/use-swipe-gesture";
import { cn } from "@/lib/utils";

export interface SwipeRevealRowProps extends Omit<ComponentProps<"tr">, "ref"> {
  /** The buttons a left swipe reveals at the row's right edge, in order. */
  actions: readonly SwipeRevealAction[];
  /** The actions are revealed. */
  open?: boolean;
  onOpenChange: (open: boolean) => void;
  /** The `<tr>` itself, such as for a sortable row. */
  ref?: Ref<HTMLTableRowElement> | undefined;
  /**
   * Where the row swipes. `"touch"` (the default): on touch screens
   * (`pointer: coarse`) only. `"any"`: everywhere, for stories.
   */
  revealOn?: "any" | "touch";
}

/**
 * `SwipeReveal` for a table row: a `<tr>` whose cells a swipe slides left to
 * reveal full-height action buttons at the row's right edge. Its children
 * are the row's cells.
 *
 * A row can't clip what slides out of it, so it slides its cells and adds a
 * cell of its own at the end, of no width, whose actions show only where the
 * cells have moved away. The table's container clips the cells that slide
 * past its left edge (give it `overflow-hidden`, as a `Card` has). Nothing
 * reaches past the row's right edge, so a table that scrolls sideways gains
 * no width, and the cell is pinned to the scroll box's right edge, so the
 * actions show there however far the table is scrolled.
 *
 * On a touch screen the cells leave sideways pans to the swipe, so in a
 * table wider than its box a sideways drag on a row scrolls the box, and
 * only a drag that starts with the box at its end slides the row. That
 * scroll follows the finger with no momentum, unlike the browser's own. A
 * pointer that goes down on a drag handle marked with `NO_SWIPE_PROPS` doesn't swipe the row.
 *
 * The same rules as `SwipeReveal`'s apply: keep the row's own controls for
 * the actions, hidden on touch screens with `HIDDEN_ON_TOUCH_SCREENS`.
 */
export function SwipeRevealRow({
  actions,
  children,
  className,
  open = false,
  onOpenChange,
  ref,
  revealOn = "touch",
  style,
  ...rowProps
}: SwipeRevealRowProps) {
  const rootRef = useRef<HTMLTableRowElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const { dragging, handlers, offset, revealWidth } = useSwipeGesture({
    actionsRef,
    onOpenChange,
    open,
    rootRef,
  });
  const onTouch = revealOn === "touch";
  // A row whose actions went away while it was open (a change that started
  // saving) closes: nothing is left to reveal. It shows closed at once, and
  // stays closed when they come back.
  const shownOffset = actions.length > 0 ? offset : 0;
  const hasActions = actions.length > 0;
  useEffect(() => {
    if (open && !hasActions) onOpenChange(false);
  }, [open, hasActions, onOpenChange]);

  return (
    <tr
      {...rowProps}
      ref={(element) => {
        rootRef.current = element;
        if (typeof ref === "function") ref(element);
        else if (ref) ref.current = element;
      }}
      className={cn(
        // The cells that slide are every one but the actions' own. Only
        // touch screens slide them, and only while the row is moved, so a
        // row at rest keeps its layout as it was, transform-free: a
        // transform on a sticky cell can hide the row's lines in iOS Safari
        // (#1281). (Tailwind reads these classes from this file, so they are
        // written out whole.)
        //
        // A row with actions leaves sideways drags to the swipe, which
        // scrolls an overflowing box first; one with none leaves them to the
        // browser. Either way a pinch still zooms.
        actions.length > 0 &&
          (onTouch
            ? "pointer-coarse:[&>td]:touch-pan-y pointer-coarse:[&>td]:touch-pinch-zoom"
            : "[&>td]:touch-pan-y [&>td]:touch-pinch-zoom"),
        (dragging || shownOffset !== 0) &&
          (onTouch
            ? "pointer-coarse:[&>td:not([data-swipe-actions-cell])]:translate-x-(--swipe-offset)"
            : "[&>td:not([data-swipe-actions-cell])]:translate-x-(--swipe-offset)"),
        !dragging &&
          "[&>td]:transition-[translate] [&>td]:duration-200 [&>td]:ease-out motion-reduce:[&>td]:transition-none",
        className,
      )}
      data-swipe-row
      style={
        {
          ...style,
          "--swipe-offset": `${String(shownOffset)}px`,
        } as CSSProperties
      }
      {...handlers}
    >
      {children}
      <td
        aria-hidden="true"
        className={cn(
          "sticky right-0 w-0 p-0",
          onTouch && "hidden pointer-coarse:table-cell",
        )}
        data-swipe-actions-cell
      >
        <div
          ref={actionsRef}
          className={cn(
            "absolute inset-y-0 right-0 flex motion-reduce:transition-none",
            // Invisible while closed, as `SwipeReveal`'s are, and until the
            // first swipe measures them: once the cells have slid back over
            // them, so their clip follows the cells without delay.
            !dragging &&
              (open
                ? "transition-[clip-path] duration-200 ease-out"
                : "invisible [transition:clip-path_200ms_ease-out,visibility_0s_200ms]"),
          )}
          data-swipe-actions
          // Only the part the cells have slid away from shows.
          style={{
            clipPath: `inset(0 0 0 ${String(revealWidth + offset)}px)`,
          }}
        >
          <SwipeActionButtons
            actions={actions}
            onClose={() => {
              onOpenChange(false);
            }}
          />
        </div>
      </td>
    </tr>
  );
}
