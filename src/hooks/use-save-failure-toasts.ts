"use client";

import { useEffect, useRef } from "react";

import {
  dismissSaveFailureToast,
  showSaveFailureToast,
} from "@/components/reconcile/save-failure-toast";

/**
 * Keeps one toast per month whose edits couldn't be saved. `failures` gives
 * each such month the numbers of its failed edits. A toast shows once per set
 * of failures, so one the user dismissed comes back only for a new failure,
 * and goes once the month has none. Leaving the page takes them all away.
 */
export function useSaveFailureToasts(
  failures: Record<string, number[]>,
  retry: (month: string) => void,
) {
  // The failures each month's toast was shown for.
  const shown = useRef(new Map<string, string>());

  useEffect(() => {
    for (const [month, edits] of Object.entries(failures)) {
      const signature = edits.join(",");
      if (shown.current.get(month) === signature) continue;
      shown.current.set(month, signature);
      showSaveFailureToast(month, () => {
        retry(month);
      });
    }
    for (const month of [...shown.current.keys()]) {
      if (month in failures) continue;
      shown.current.delete(month);
      dismissSaveFailureToast(month);
    }
  }, [failures, retry]);

  useEffect(() => {
    const months = shown.current;
    return () => {
      for (const month of months.keys()) dismissSaveFailureToast(month);
      months.clear();
    };
  }, []);
}
