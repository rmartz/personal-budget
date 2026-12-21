import type { CalendarDay } from "@/lib/dates";
import { getAdminDatabase } from "@/lib/firebase/admin";
import {
  budgetLedgerSettingsToFirebase,
  type FirebaseBudgetLedger,
  type FirebaseBudgetLedgerSettings,
} from "@/lib/firebase/schema/budget-ledgers";
import { cashCapChangeDay, withCashCapRecorded } from "@/lib/ledgers/cash-cap";
import type { UpdateLedgerBody } from "@/lib/ledgers/schema";
import { startingBalanceUpdates } from "@/server/data/ledger-starting-balance";
import { getLedger } from "@/server/data/ledgers";

/**
 * Changes a ledger's settings, and its starting balance (#849) when the
 * update carries one, scoped to the user's own data like the rest of
 * `@/server/data/ledgers`.
 */
export async function updateLedger(
  uid: string,
  id: string,
  input: UpdateLedgerBody,
): Promise<void> {
  const updates: Partial<FirebaseBudgetLedger> &
    Record<`priorSettings/${CalendarDay}`, FirebaseBudgetLedgerSettings> = {};
  if (input.name !== undefined) {
    updates.name = input.name;
  }
  const before =
    input.cashCap !== undefined || input.startingCash !== undefined
      ? await getLedger(uid, id)
      : undefined;
  if (input.cashCap !== undefined) {
    if (input.changedOn === undefined) {
      throw new Error("changedOn is required when changing the cash cap");
    }
    updates.cashCap = input.cashCap ?? null;
    // Record the cap in force before the change under its day, so the days
    // before it keep settling with that cap. Only that day's entry is
    // written, so the rest of the history is never rewritten.
    if (before === undefined) {
      throw new Error(`Ledger ${id} is missing or can't be read`);
    }
    const day = cashCapChangeDay(before, input.changedOn);
    const recorded = withCashCapRecorded(
      before,
      { ...before, cashCap: input.cashCap ?? undefined },
      day,
    ).priorSettings?.[day];
    if (recorded) {
      updates[`priorSettings/${day}`] =
        budgetLedgerSettingsToFirebase(recorded);
    }
  }
  let starting: Record<string, unknown> = {};
  if (input.startingCash !== undefined) {
    if (before === undefined) {
      throw new Error(`Ledger ${id} is missing or can't be read`);
    }
    starting = await startingBalanceUpdates(uid, before, {
      startingCash: input.startingCash,
      startingInvested: input.startingInvested ?? 0,
    });
  }
  const root = getAdminDatabase().ref(`users/${uid}`);
  if (Object.keys(starting).length === 0) {
    await root.child(`budgetLedgers/${id}`).update(updates);
    return;
  }
  // The settings and the starting balance land together, or neither does.
  await root.update({
    ...Object.fromEntries(
      Object.entries(updates).map(([path, value]) => [
        `budgetLedgers/${id}/${path}`,
        value,
      ]),
    ),
    ...starting,
  });
}
