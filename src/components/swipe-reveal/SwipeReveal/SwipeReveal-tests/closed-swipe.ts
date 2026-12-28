import type { SwipeOpenRowProps } from "@/components/swipe-reveal/SwipeReveal";

/** A row's swipe state, closed, for specs and stories of one row. */
export const CLOSED_SWIPE: SwipeOpenRowProps = {
  open: false,
  onOpenChange: () => undefined,
};
