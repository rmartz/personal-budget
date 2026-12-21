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
 * - Once the links have shown for a user, they stay. A ledgers retry that
 *   succeeds clears the failure that let them show, and must not hide them.
 */
export function useNavState(
  uid: string,
  input: Omit<NavStateInput, "annuitiesWaitOver">,
): NavState {
  const [waitOverFor, setWaitOverFor] = useState<string>();
  const [readyFor, setReadyFor] = useState<string>();
  const { annuitiesLoading } = input;

  useEffect(() => {
    if (!annuitiesLoading) return;
    const timer = setTimeout(() => {
      setWaitOverFor(uid);
    }, ANNUITIES_WAIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [annuitiesLoading, uid]);

  const shown = readyFor === uid;
  const nav = toNavState({
    ...input,
    annuitiesWaitOver: shown || waitOverFor === uid,
  });
  if (nav.kind === "ready" && !shown) setReadyFor(uid);
  return nav;
}
