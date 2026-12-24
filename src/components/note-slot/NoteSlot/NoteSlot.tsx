"use client";

import { type ReactNode, useLayoutEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

export interface NoteSlotProps {
  /** The notes, warnings or errors shown now, if any. */
  children?: ReactNode;
  className?: string;
}

/**
 * Holds the space of the notes under a form's fields (#1217). It grows as a
 * note appears but never shrinks while it is shown, so a note that goes away
 * as the user types leaves its space empty instead of pulling the fields and
 * buttons below it up under their pointer. Its space resets each time it is
 * shown afresh, as a dialog's content is each time it opens.
 */
export function NoteSlot({ children, className }: NoteSlotProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [heldHeight, setHeldHeight] = useState(0);

  const hold = () => {
    const content = contentRef.current;
    if (content === null) return;
    const height = content.offsetHeight;
    setHeldHeight((held) => Math.max(held, height));
  };

  // Each render that changes its notes is measured before the browser
  // paints it; an unchanged height leaves the state as it is.
  useLayoutEffect(hold);

  // A note that rewraps, as the window narrows, is held too.
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (content === null || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(hold);
    observer.observe(content);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div
      // Until a note first shows, an empty slot takes no room, not even the
      // gap of the form it sits in. A live region kept in the page while it
      // has nothing to say (`TargetCashCapWarning`) counts as empty.
      className={cn(
        heldHeight === 0 &&
          "has-[>div:empty]:hidden has-[>div>:only-child:empty]:hidden",
        className,
      )}
      style={heldHeight > 0 ? { minHeight: heldHeight } : undefined}
    >
      <div ref={contentRef} className="flex flex-col gap-1">
        {children}
      </div>
    </div>
  );
}
