"use client";

import { useQueryClient } from "@tanstack/react-query";

import { useMonthBalances } from "@/hooks/use-month-balances";
import { calendarDayMonth, todayCalendarDay } from "@/lib/calendar-day";
import {
  deleteHoldingValue,
  recordHoldingValue,
} from "@/services/holding-values";

/**
 * Records and deletes a holding's entered values (#1080). Today's value is
 * also this month's balance of the holding, saved the way Update value saves
 * it, so Reconcile counts it as entered; an earlier day's is history only.
 * The values themselves update live (`useHoldingValues`).
 */
export function useRecordHoldingValue(uid: string) {
  const queryClient = useQueryClient();
  const monthBalances = useMonthBalances(uid);
  const refresh = () =>
    void queryClient.invalidateQueries({
      queryKey: ["investments-summary", uid],
    });

  const recordValue = async (
    holdingId: string,
    date: string,
    value: number,
  ): Promise<void> => {
    if (!uid) {
      throw new Error("Cannot record a value: user is not authenticated");
    }
    // Today's value is this month's balance only when today falls in the
    // month still open: on a new month's first hours the open month is the
    // last one, whose balance a value of today mustn't replace.
    if (
      date === todayCalendarDay() &&
      calendarDayMonth(date) === monthBalances.month &&
      monthBalances.canUpdate
    ) {
      // The month's PATCH writes today's value entry with the balance.
      await monthBalances.save(monthBalances.month, {
        holdingBalances: { [holdingId]: value },
      });
      return;
    }
    await recordHoldingValue(uid, { date, holdingId, value });
    refresh();
  };

  const deleteValue = async (id: string): Promise<void> => {
    if (!uid) {
      throw new Error("Cannot delete a value: user is not authenticated");
    }
    await deleteHoldingValue(uid, id);
    refresh();
  };

  return {
    deleteValue,
    /** This month's entered balances, undefined while they load. */
    monthHoldingBalances:
      monthBalances.reconciliation === undefined
        ? undefined
        : (monthBalances.reconciliation?.holdingBalances ?? {}),
    recordValue,
  };
}
