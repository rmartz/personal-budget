import { toast } from "sonner";

import { SAVE_FAILURE_TOAST_COPY as COPY } from "@/components/reconcile/save-failure-toast.copy";
import { formatIsoMonthLong } from "@/lib/dates";

function toastId(month: string): string {
  return `reconcile-save-failed-${month}`;
}

/**
 * Shows that `month` (`YYYY-MM`) has edits that couldn't be saved, with Retry.
 * It stays until the month saves or the user dismisses it, and showing it
 * again replaces it, so a month has one at most.
 */
export function showSaveFailureToast(month: string, onRetry: () => void) {
  toast.error(COPY.failed(formatIsoMonthLong(month)), {
    action: { label: COPY.retry, onClick: onRetry },
    closeButton: true,
    duration: Number.POSITIVE_INFINITY,
    id: toastId(month),
  });
}

/** Takes away the month's failure toast, if it shows. */
export function dismissSaveFailureToast(month: string) {
  toast.dismiss(toastId(month));
}
