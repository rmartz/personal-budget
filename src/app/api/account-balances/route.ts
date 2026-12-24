import { NextResponse } from "next/server";

import { readLatestBalances } from "@/server/data/account-balances";
import { withIdentity } from "@/server/http/with-identity";

/**
 * `GET /api/account-balances` — each account's latest stored balance and the
 * month it was entered for, keyed by account id (`balances`), and each card's
 * latest statement and total balance, each with its own month, keyed by card
 * id (`cardBalances`). An account or card with no balance yet has no entry.
 */
export const GET = withIdentity(async (uid) => {
  const { balances, cardBalances } = await readLatestBalances(uid);
  return NextResponse.json({ balances, cardBalances });
});
