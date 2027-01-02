"use client";

import type { ReactNode } from "react";
import { useRef } from "react";

import {
  SwipeActionButtons,
  type SwipeRevealAction,
} from "@/components/swipe-reveal/SwipeActionButtons";
import { useSwipeGesture } from "@/components/swipe-reveal/SwipeReveal/use-swipe-gesture";
import { cn } from "@/lib/utils";

export type { SwipeRevealAction };

export interface SwipeRevealProps {
  /** The buttons a left swipe reveals at the row's right edge, in order. */
  actions: readonly SwipeRevealAction[];
  /** The row itself, which slides left to reveal {@link actions}. */
  children: ReactNode;
  className?: string;
  /** The actions are revealed. */
  open?: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Where the row swipes. `"touch"` (the default): on touch screens
   * (`pointer: coarse`) only, where the row's own menu should be hidden
   * with {@link HIDDEN_ON_TOUCH_SCREENS}. `"any"`: everywhere, for stories.
   */
  revealOn?: "any" | "touch";
}

/**
 * Classes that hide a row's own actions menu on touch screens, where the
 * swipe replaces it, while keeping it in the tab order and the
 * accessibility tree: it shows again on keyboard focus, and while its menu
 * is open, which a menu needs to anchor to. Swiping can't be discovered or
 * done with a keyboard or screen reader, so the menu stays their way to the
 * actions.
 */
export const HIDDEN_ON_TOUCH_SCREENS =
  // Scoped rather than undone with `not-sr-only`, which would reset the
  // button's own size and position when it shows.
  "pointer-coarse:not-focus-visible:not-data-popup-open:sr-only";

/**
 * A row that a swipe slides left to reveal full-height action buttons
 * behind it. A table row uses `SwipeRevealRow` instead.
 *
 * It swipes only where its actions are displayed (see
 * {@link SwipeRevealProps.revealOn}), with any pointer there; how the swipe
 * moves is `useSwipeGesture`'s. The actions are a pointer shortcut, hidden
 * from the tab order and screen readers: keep the same actions in a menu
 * the row hides with {@link HIDDEN_ON_TOUCH_SCREENS}. Left-to-right only.
 */
export function SwipeReveal({
  actions,
  children,
  className,
  open = false,
  onOpenChange,
  revealOn = "touch",
}: SwipeRevealProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const { dragging, handlers, offset } = useSwipeGesture({
    actionsRef,
    onOpenChange,
    open,
    rootRef,
  });

  return (
    // `isolate` keeps the row's stacking inside it, under the page's menus.
    <div
      ref={rootRef}
      className={cn("relative isolate overflow-hidden", className)}
    >
      <div
        className={cn(
          "relative z-10 touch-pan-y touch-pinch-zoom bg-[var(--row-bg,var(--card))]",
          !dragging &&
            "transition-transform duration-200 ease-out motion-reduce:transition-none",
        )}
        data-swipe-content
        style={{ transform: `translateX(${String(offset)}px)` }}
        {...handlers}
      >
        {children}
      </div>
      <div
        ref={actionsRef}
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 right-0 flex transition-[visibility] motion-reduce:transition-none",
          revealOn === "touch" && "hidden pointer-coarse:flex",
          // A closed row's actions are invisible, or their colour shows as a
          // hairline at the row's anti-aliased edges. They stay laid out, so
          // a swipe can measure them, and stay visible while the row slides
          // shut.
          !open && !dragging && "invisible delay-200",
        )}
        data-swipe-actions
      >
        <SwipeActionButtons
          actions={actions}
          onClose={() => {
            onOpenChange(false);
          }}
        />
      </div>
    </div>
  );
}
