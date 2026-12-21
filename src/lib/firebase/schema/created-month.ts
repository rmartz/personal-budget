import { z } from "zod";

import { isIsoMonth, latestIsoMonthAnywhere } from "@/lib/dates";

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

/** A create's input with the month it is added in, which every client create must give. */
export type WithCreatedMonth<T> = Omit<T, "createdMonth"> & {
  createdMonth: string;
};

/** A setup record to add: everything but its id, with `createdMonth`. */
export type NewSetupRecord<T extends { createdMonth?: string; id: string }> =
  WithCreatedMonth<Omit<T, "id">>;

/**
 * Whether a `createdMonth` sent to the server is later than the month in every
 * timezone at `now`, as from a clock set ahead. Stored, it would leave the record
 * out of the months before it, so a create sending one is refused.
 */
export function isCreatedMonthAhead(
  createdMonth: string | undefined,
  now: Date,
): boolean {
  return (
    createdMonth !== undefined && createdMonth > latestIsoMonthAnywhere(now)
  );
}

/** The `createdMonth` field to store, left out when there is none. */
export function createdMonthField(createdMonth: string | undefined): {
  createdMonth?: string;
} {
  return createdMonth === undefined ? {} : { createdMonth };
}
