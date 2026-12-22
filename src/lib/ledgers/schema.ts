import { z } from "zod";

import { calendarDaySchema, isTodaySomewhere } from "@/lib/dates";
import { recordKeySchema } from "@/lib/firebase/record-key";

/**
 * Shared input contracts for ledger writes, validated identically at every
 * boundary — the HTTP endpoints the UI calls and the MCP tools agents call.
 * The field validators are exported so the MCP tools (which also carry an `id`)
 * can compose them without redefining the rules. The inferred types are
 * structurally compatible with `CreateLedgerInput` / `UpdateLedgerInput` in
 * `@/lib/types`, except that an update body also carries `changedOn`, the day
 * a new cash cap applies from, which the client service adds.
 */

const ledgerName = z.string().trim().min(1);
const ledgerCashCap = z.number().nonnegative();

export const ledgerIdSchema = z
  .string()
  .min(1)
  .regex(/^[^/]+$/, "id must be a single path segment");

// Starting cash may be negative: a ledger can start already owing money
// (#1155). Starting investments can't be worth less than nothing.
const startingCashAmount = z.number();
const startingInvestedAmount = z.number().nonnegative();

/**
 * A new ledger, with the money it starts with (#849): `startingCash` and
 * `startingInvested`, saved as its starting balance on `startedOn`, the
 * user's today, which either amount requires.
 */
export const createLedgerSchema = z
  .object({
    name: ledgerName,
    cashCap: ledgerCashCap.optional(),
    startingCash: startingCashAmount.optional(),
    startingInvested: startingInvestedAmount.optional(),
    startedOn: calendarDaySchema.optional(),
  })
  .refine(
    (data) =>
      ((data.startingCash ?? 0) === 0 && (data.startingInvested ?? 0) === 0) ||
      data.startedOn !== undefined,
    {
      error: "startedOn is required with a starting balance",
      path: ["startedOn"],
    },
  )
  // As for a cash cap's `changedOn`: the server can't know the user's
  // timezone, so this bounds the day to about a day either side of today.
  .refine(
    (data) =>
      data.startedOn === undefined ||
      isTodaySomewhere(data.startedOn, new Date()),
    { error: "startedOn must be today", path: ["startedOn"] },
  );

/**
 * `POST /api/ledgers`: also the key the dialog made for the ledger
 * (`newRecordKey`), so a retried create finds it. The MCP tool takes no key.
 */
export const createLedgerRequestSchema = z.intersection(
  createLedgerSchema,
  z.object({ id: recordKeySchema.optional() }),
);

export const ledgerUpdateFields = {
  name: ledgerName.optional(),
  cashCap: ledgerCashCap.nullable().optional(),
  // The calendar day the change is made, in the user's timezone: a new cash
  // cap applies from this day on, and earlier days keep the cap they had.
  changedOn: calendarDaySchema.optional(),
  // The starting balance's new parts (#849), both together: both 0 removes
  // it. Refused once the month of the ledger's creation day has closed.
  startingCash: startingCashAmount.optional(),
  startingInvested: startingInvestedAmount.optional(),
};

export const updateLedgerSchema = z
  .object(ledgerUpdateFields)
  .refine(
    (data) =>
      data.name !== undefined ||
      data.cashCap !== undefined ||
      data.startingCash !== undefined,
    { error: "At least one field must be provided" },
  )
  .refine(
    (data) =>
      (data.startingCash === undefined) ===
      (data.startingInvested === undefined),
    {
      error: "startingCash and startingInvested are set together",
      path: ["startingInvested"],
    },
  )
  .refine(
    (data) => data.cashCap === undefined || data.changedOn !== undefined,
    {
      error: "changedOn is required when changing the cash cap",
      path: ["changedOn"],
    },
  )
  // The server can't know the user's timezone, so this bounds a change's
  // date to about a day either side: it can't reach further back into days
  // already settled, or further ahead.
  .refine(
    (data) =>
      data.cashCap === undefined ||
      data.changedOn === undefined ||
      isTodaySomewhere(data.changedOn, new Date()),
    { error: "changedOn must be today", path: ["changedOn"] },
  );

export type CreateLedgerBody = z.infer<typeof createLedgerSchema>;
export type UpdateLedgerBody = z.infer<typeof updateLedgerSchema>;
