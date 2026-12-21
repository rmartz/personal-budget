import { NextResponse } from "next/server";

/**
 * The answer to a create sent again with a key a first attempt already used:
 * 200 with the record that attempt added, as `{ [name]: record }`, or 409 if
 * that record can't be read. Nothing is written either way.
 */
export function existingRecordResponse(
  name: "account" | "creditCard" | "ledger",
  record: unknown,
): NextResponse {
  return record === undefined
    ? NextResponse.json({ error: "exists" }, { status: 409 })
    : NextResponse.json({ [name]: record }, { status: 200 });
}
