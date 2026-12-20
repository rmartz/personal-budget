import { NextResponse } from "next/server";

import { createAccountSchema } from "@/lib/accounts/schema";
import { hasIsoMonthEndedEverywhere } from "@/lib/dates";
import { createReconciliationAccount } from "@/server/data/reconciliation-accounts";
import { listReconciliationAccounts } from "@/server/data/reconciliation-lists";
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
 * history: the request is refused with 409 and nothing is written.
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

  const { startingBalance, ...input } = parsed.data;
  const now = new Date();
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
  );
  return NextResponse.json({ account }, { status: 201 });
});
