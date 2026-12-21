import { z } from "zod";

import { isIsoMonth } from "@/lib/dates";

/**
 * The user's local month (`YYYY-MM`) when a setup record (an account, card,
 * expense or holding) was added. A month before it leaves the record out unless
 * something was entered for it there (`setupForMonth`). Absent on records saved
 * before it was stored, which count in every month.
 */
export const createdMonthSchema = z
  .string()
  .refine(isIsoMonth, "createdMonth must be YYYY-MM")
  .optional();

/**
 * A setup record to add: everything but its id, and the month it is added in,
 * which every client create must give.
 */
export type NewSetupRecord<T extends { createdMonth?: string; id: string }> =
  Omit<T, "createdMonth" | "id"> & { createdMonth: string };

/** The `createdMonth` field to store, left out when there is none. */
export function createdMonthField(createdMonth: string | undefined): {
  createdMonth?: string;
} {
  return createdMonth === undefined ? {} : { createdMonth };
}
