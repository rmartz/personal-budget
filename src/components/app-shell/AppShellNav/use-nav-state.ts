import { useEffect, useState } from "react";

import {
  type NavState,
  type NavStateInput,
  toNavState,
} from "@/components/app-shell/AppShellNav/nav-links";

/** How long the nav waits for the annuities before showing its links anyway. */
export const ANNUITIES_WAIT_MS = 2000;

/**
 * The nav's state for the signed-in user, `uid`. Two rules keep its links
 * from appearing late or going away again:
 * - The wait for the annuities lasts at most `ANNUITIES_WAIT_MS` from when
 *   their subscription starts. It neither answers nor fails while the
 *   database is unreachable.
 * - Once the links have shown for a user, nothing holds them again. A
 *   ledgers retry that succeeds clears the failure that let them show, and a
 *   page that refetches failed ledgers starts a new load; neither may hide
 *   them. While such a load runs, the ledgers item stays on the list, as it
 *   was after the failure.
 * Both rules start over when the user changes, signing out included.
 */
export function useNavState(
  uid: string,
  input: Omit<NavStateInput, "annuitiesWaitOver">,
): NavState {
  const [trackedUid, setTrackedUid] = useState(uid);
  const [waitOver, setWaitOver] = useState(false);
  const [shown, setShown] = useState(false);
  if (trackedUid !== uid) {
    setTrackedUid(uid);
    setWaitOver(false);
    setShown(false);
  }
  const { annuitiesLoading } = input;

  useEffect(() => {
    if (!annuitiesLoading) return;
    const timer = setTimeout(() => {
      setWaitOver(true);
    }, ANNUITIES_WAIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [annuitiesLoading, uid]);

  const current = trackedUid === uid;
  const nav = toNavState(
    current && shown
      ? { ...input, annuitiesWaitOver: true, ledgersFailed: true }
      : { ...input, annuitiesWaitOver: current && waitOver },
  );
  if (nav.kind === "ready" && current && !shown) setShown(true);
  return nav;
}
