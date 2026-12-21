import { NextResponse } from "next/server";

import { createAccountSchema } from "@/lib/accounts/schema";
import { hasIsoMonthEndedEverywhere } from "@/lib/dates";
import { readOrReport } from "@/lib/firebase/read-or-report";
import { isCreatedMonthAhead } from "@/lib/firebase/schema/created-month";
import { firebaseToReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { closeEndedMonths } from "@/server/data/close-months";
import { findExistingRecord } from "@/server/data/existing-record";
import {
  createReconciliationAccount,
  readEnteredBalance,
} from "@/server/data/reconciliation-accounts";
import { listReconciliationAccounts } from "@/server/data/reconciliation-lists";
import { existingRecordResponse } from "@/server/http/existing-record-response";
import { withIdentity } from "@/server/http/with-identity";

/** `GET /api/reconciliation-accounts` — the user's reconciliation accounts. */
export const GET = withIdentity(async (uid) => {
  const accounts = await listReconciliationAccounts(uid);
  return NextResponse.json({ accounts });
});

/**
 * `POST /api/reconciliation-accounts` — adds a cash account and, when
 * `startingBalance` is given, enters it as the account's balance in that
 * month's reconciliation. A month that has ended in every timezone is fixed
 * history: the request is refused with 409 and no account is added. Ended
 * months are closed first, with or without a balance, so that each one closes
 * with the accounts it had. One that can't close doesn't stop the create.
 *
 * Sent again with the key of an account it already added, it answers with
 * that account and writes nothing, even once the balance's month has ended
 * (#985).
 */
export const POST = withIdentity(async (uid, request) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  const { id, startingBalance, ...input } = parsed.data;
  const now = new Date();
  if (isCreatedMonthAhead(input.createdMonth, now)) {
    return NextResponse.json(
      { error: "createdMonth is later than any timezone's month" },
      { status: 400 },
    );
  }
  const existing = await findExistingRecord(uid, "reconciliationAccounts", id);
  if (existing.found) {
    const { data, key } = existing;
    const enteredBalance =
      startingBalance === undefined
        ? undefined
        : await readEnteredBalance(uid, startingBalance.month, key);
    return existingRecordResponse(
      "account",
      readOrReport(key, () => firebaseToReconciliationAccount(key, data)),
      (account) =>
        account.name === input.name &&
        account.tier === input.tier &&
        account.targetFloat === input.targetFloat &&
        enteredBalance === startingBalance?.amount,
    );
  }
  await closeEndedMonths(uid, now);
  if (
    startingBalance !== undefined &&
    hasIsoMonthEndedEverywhere(startingBalance.month, now)
  ) {
    return NextResponse.json({ error: "closed" }, { status: 409 });
  }
  const account = await createReconciliationAccount(
    uid,
    input,
    startingBalance,
    now,
    id,
  );
  return NextResponse.json({ account }, { status: 201 });
});
