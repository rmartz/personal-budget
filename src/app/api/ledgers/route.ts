import { NextResponse } from "next/server";

import { readOrReport } from "@/lib/firebase/read-or-report";
import { firebaseToBudgetLedger } from "@/lib/firebase/schema/budget-ledgers";
import { createLedgerRequestSchema } from "@/lib/ledgers/schema";
import { writeDueBillsBeforeRead } from "@/server/data/due-bills";
import { findExistingRecord } from "@/server/data/existing-record";
import { createLedger, listLedgers } from "@/server/data/ledgers";
import { existingRecordResponse } from "@/server/http/existing-record-response";
import { postedThroughParam } from "@/server/http/posted-through";
import { withIdentity } from "@/server/http/with-identity";

/**
 * `GET /api/ledgers?postedThrough=YYYY-MM-DD` — the user's ledgers, their
 * balances counting the transactions dated by `postedThrough`, the browser's
 * today (#1157). It first writes the Bills' due payments (#1291).
 */
export const GET = withIdentity(async (uid, request) => {
  const param = postedThroughParam(request);
  if (!param.ok) return param.response;
  await writeDueBillsBeforeRead(uid, new Date());
  const ledgers = await listLedgers(uid, param.postedThrough);
  return NextResponse.json({ ledgers });
});

/**
 * `POST /api/ledgers` — adds a ledger, at the key sent with it if there is one.
 * Sent again with that key, it answers with the ledger already there and adds
 * nothing (#985).
 */
export const POST = withIdentity(async (uid, request) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createLedgerRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  const { id, ...input } = parsed.data;
  const existing = await findExistingRecord(uid, "budgetLedgers", id);
  if (existing.found) {
    const { data, key } = existing;
    return existingRecordResponse(
      "ledger",
      readOrReport(key, () => firebaseToBudgetLedger(key, data)),
      (ledger) =>
        ledger.name === input.name && ledger.cashCap === input.cashCap,
    );
  }
  const ledger = await createLedger(uid, input, id);
  return NextResponse.json({ ledger }, { status: 201 });
});
