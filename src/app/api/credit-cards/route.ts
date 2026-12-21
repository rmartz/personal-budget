import { NextResponse } from "next/server";

import { createCreditCardRequestSchema } from "@/lib/credit-cards/schema";
import { readOrReport } from "@/lib/firebase/read-or-report";
import { isCreatedMonthAhead } from "@/lib/firebase/schema/created-month";
import { firebaseToCreditCard } from "@/lib/firebase/schema/credit-cards";
import { createCreditCard, listCreditCards } from "@/server/data/credit-cards";
import { findExistingRecord } from "@/server/data/existing-record";
import { existingRecordResponse } from "@/server/http/existing-record-response";
import { withIdentity } from "@/server/http/with-identity";

/** `GET /api/credit-cards` — the user's credit cards. */
export const GET = withIdentity(async (uid) => {
  const creditCards = await listCreditCards(uid);
  return NextResponse.json({ creditCards });
});

/**
 * `POST /api/credit-cards` — adds a credit card, at the key sent with it if
 * there is one. Sent again with that key, it answers with the card already
 * there and adds nothing (#985).
 */
export const POST = withIdentity(async (uid, request) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createCreditCardRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  if (isCreatedMonthAhead(parsed.data.createdMonth, new Date())) {
    return NextResponse.json(
      { error: "createdMonth is later than any timezone's month" },
      { status: 400 },
    );
  }

  const { id, ...input } = parsed.data;
  const existing = await findExistingRecord(uid, "creditCards", id);
  if (existing.found) {
    const { data, key } = existing;
    return existingRecordResponse(
      "creditCard",
      readOrReport(key, () => firebaseToCreditCard(key, data)),
      (card) => card.name === input.name,
    );
  }
  const creditCard = await createCreditCard(uid, input, id);
  return NextResponse.json({ creditCard }, { status: 201 });
});
