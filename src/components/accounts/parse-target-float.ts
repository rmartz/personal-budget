import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";

const AMOUNT = /^(\d+\.?\d*|\.\d+)$/;

export interface ParsedTargetFloat {
  error?: string;
  value?: number;
}

/**
 * Reads a typed reserve (stored as `targetFloat`). It is optional: a blank
 * one has no value, and counts as 0 wherever it is used.
 */
export function parseTargetFloat(text: string): ParsedTargetFloat {
  const trimmed = text.trim();
  if (trimmed === "") return {};
  return AMOUNT.test(trimmed)
    ? { value: Number(trimmed) }
    : { error: TARGET_FLOAT_FIELD_COPY.invalidError };
}
