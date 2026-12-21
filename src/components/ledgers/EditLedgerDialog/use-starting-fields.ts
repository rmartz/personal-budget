import { useRef, useState } from "react";

import type { StartingParts } from "@/lib/ledgers/starting-balance";

/**
 * Edit ledger's Starting cash and Starting invested (#849): loaded with
 * `load` each time the dialog opens, and shown only when it gives parts.
 * A failed load leaves them hidden; the server checks the starting
 * balance's month on save either way.
 */
export function useStartingFields(
  load: (() => Promise<StartingParts | undefined>) | undefined,
) {
  const [initial, setInitial] = useState<StartingParts>();
  const [cash, setCash] = useState<number>();
  const [invested, setInvested] = useState<number>();
  // Counts opens, so parts loaded for an earlier open are dropped.
  const opening = useRef(0);

  const show = async (isCurrent: () => boolean) => {
    if (load === undefined) return;
    let parts: StartingParts | undefined;
    try {
      parts = await load();
    } catch {
      return;
    }
    if (parts === undefined || !isCurrent()) return;
    setInitial(parts);
    setCash(parts.cash);
    setInvested(parts.invested);
  };

  /** Clears the fields, and loads them again when the dialog opens. */
  const reload = (open: boolean) => {
    setInitial(undefined);
    setCash(undefined);
    setInvested(undefined);
    const thisOpen = ++opening.current;
    if (open) void show(() => thisOpen === opening.current);
  };

  /**
   * The parts to save, only when they changed, so a rename never needs the
   * starting balance's month to be open.
   */
  const changes = () =>
    initial !== undefined &&
    ((cash ?? 0) !== initial.cash || (invested ?? 0) !== initial.invested)
      ? { startingCash: cash ?? 0, startingInvested: invested ?? 0 }
      : {};

  return {
    cash,
    changes,
    invested,
    reload,
    setCash,
    setInvested,
    shown: initial !== undefined,
  };
}
