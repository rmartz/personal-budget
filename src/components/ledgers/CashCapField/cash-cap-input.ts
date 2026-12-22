import { CASH_CAP_FIELD_COPY } from "@/components/ledgers/CashCapField/CashCapField.copy";

/** A cash cap as typed: the cap, none (empty), or why it can't be saved. */
export type CashCapInput =
  | { cashCap: number | undefined; error?: undefined }
  | { cashCap?: undefined; error: string };

/** Reads a cash cap as typed: empty is none, otherwise a positive number. */
export function parseCashCap(raw: string): CashCapInput {
  if (raw.trim() === "") return { cashCap: undefined };
  const parsed = Number(raw);
  return isNaN(parsed) || parsed <= 0
    ? { error: CASH_CAP_FIELD_COPY.invalid }
    : { cashCap: parsed };
}
