import { NextResponse } from "next/server";

import { readLatestAccountBalances } from "@/server/data/account-balances";
import { withIdentity } from "@/server/http/with-identity";

/**
 * `GET /api/account-balances` — each account's latest stored balance and the
 * month it was entered for, keyed by account id. An account with no balance
 * yet has no entry.
 */
export const GET = withIdentity(async (uid) => {
  const balances = await readLatestAccountBalances(uid);
  return NextResponse.json({ balances });
});
