import { z } from "zod";

import { calendarDaySchema } from "@/lib/calendar-day";
import { formatIsoTimestamp, parseIsoTimestamp } from "@/lib/dates";

/**
 * A holding's value on a day, as the user entered it (#1080), stored at
 * `users/{uid}/holdingValues/{date}_{holdingId}`: one per holding per day, so
 * entering the same day again corrects it, and the entries of other days stay
 * as history. A flat collection, like `investmentTrades`, so an entry outlives
 * its holding and values over time can be read in one pass.
 */
const FirebaseHoldingValueSchema = z.object({
  date: calendarDaySchema,
  holdingId: z.string().min(1),
  recordedAt: z.iso.datetime(),
  value: z.number(),
});

export type FirebaseHoldingValue = z.infer<typeof FirebaseHoldingValueSchema>;

export interface HoldingValue {
  /** The user's local `YYYY-MM-DD` day the value is for. */
  date: string;
  holdingId: string;
  /** The entry's key: `holdingValueKey(date, holdingId)`. */
  id: string;
  recordedAt: Date;
  /** The holding's worth that day, in dollars. */
  value: number;
}

/**
 * The key of a holding's value on a day. The date leads, so the keys sort by
 * day. A holding id may itself hold `_`, so a key is only ever built, never
 * split: read `date` and `holdingId` from the record.
 */
export function holdingValueKey(date: string, holdingId: string): string {
  return `${date}_${holdingId}`;
}

export function holdingValueToFirebase(
  entry: Omit<HoldingValue, "id">,
): FirebaseHoldingValue {
  return {
    date: entry.date,
    holdingId: entry.holdingId,
    recordedAt: formatIsoTimestamp(entry.recordedAt),
    value: entry.value,
  };
}

export function firebaseToHoldingValue(
  id: string,
  data: unknown,
): HoldingValue {
  const parsed = FirebaseHoldingValueSchema.parse(data);
  return {
    date: parsed.date,
    holdingId: parsed.holdingId,
    id,
    recordedAt: parseIsoTimestamp(parsed.recordedAt),
    value: parsed.value,
  };
}
