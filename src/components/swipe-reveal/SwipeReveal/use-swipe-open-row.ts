"use client";

import { useState } from "react";

/** The props that tie one row's `SwipeReveal` to its list's open row. */
export interface SwipeOpenRowProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Keeps one row of a list swiped open at a time. Returns, for a row's id,
 * the `open` and `onOpenChange` props to give its `SwipeReveal`.
 */
export function useSwipeOpenRow(): (id: string) => SwipeOpenRowProps {
  const [openId, setOpenId] = useState<string | undefined>();
  return (id) => ({
    open: openId === id,
    onOpenChange: (open) => {
      setOpenId((current) =>
        open ? id : current === id ? undefined : current,
      );
    },
  });
}
