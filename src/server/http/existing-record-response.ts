import { NextResponse } from "next/server";

/**
 * The answer to a create sent again with a key a first attempt already used:
 * 200 with the record that attempt added, as `{ [name]: record }`, if the
 * request asks for the same record. Otherwise 409: `exists` if that record
 * can't be read, `changed` if the request's details differ from it. Nothing
 * is written either way. The dialogs resend a failed create unchanged, so
 * `changed` is only a backstop.
 */
export function existingRecordResponse<T>(
  name: "account" | "creditCard" | "ledger",
  record: T | undefined,
  isSameRecord: (record: T) => boolean,
): NextResponse {
  if (record === undefined) {
    return NextResponse.json({ error: "exists" }, { status: 409 });
  }
  return isSameRecord(record)
    ? NextResponse.json({ [name]: record }, { status: 200 })
    : NextResponse.json({ error: "changed" }, { status: 409 });
}
