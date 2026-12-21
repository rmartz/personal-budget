import type { CalendarDay } from "@/lib/dates";
import { getAdminDatabase } from "@/lib/firebase/admin";
import { readOrReport } from "@/lib/firebase/read-or-report";
import { budgetLedgerTransactionToFirebase } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedger,
  budgetLedgerSettingsToFirebase,
  budgetLedgerToFirebase,
  type FirebaseBudgetLedger,
  type FirebaseBudgetLedgerSettings,
  firebaseToBudgetLedger,
} from "@/lib/firebase/schema/budget-ledgers";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import {
  latestActivityByLedger,
  type LedgerActivity,
} from "@/lib/ledgers/activity";
import { cashCapChangeDay, withCashCapRecorded } from "@/lib/ledgers/cash-cap";
import { DEFAULT_LEDGER_NAME } from "@/lib/ledgers/default-ledger";
import type { UpdateLedgerBody } from "@/lib/ledgers/schema";
import { startingBalanceOf } from "@/lib/ledgers/starting-balance";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import type { CreateLedgerInput } from "@/lib/types";
import {
  listAllTransactions,
  listTransactions,
} from "@/server/data/transactions";

/**
 * Server-side ledger data access over the Firebase Admin SDK — the single layer
 * shared by the HTTP endpoints (UI) and the MCP tools (agents). Every function
 * is scoped to a `uid` derived once from a verified identity, so a caller can
 * only ever reach its own `users/${uid}/...` subtree. Future incremental
 * read-time schema migrations belong here, behind the `firebaseTo*` converters.
 */

function userRef(uid: string) {
  return getAdminDatabase().ref(`users/${uid}`);
}

/**
 * Gives a user with no stored ledgers one empty default ledger, and returns
 * what is stored afterwards. The transaction writes only if there is still
 * nothing, so of several tabs or retries at once only the first creates one.
 * Another write to the user's data in this process can abort the transaction,
 * so what is stored is read again whatever its outcome, and a failure matters
 * only if it leaves the user without a ledger.
 */
async function createDefaultLedger(uid: string) {
  const ledgersRef = userRef(uid).child("budgetLedgers");
  const { key } = ledgersRef.push();
  if (!key) {
    throw new Error("Failed to generate ledger key");
  }
  const ledger = budgetLedgerToFirebase({
    name: DEFAULT_LEDGER_NAME,
    cashCap: undefined,
  });
  const [write] = await Promise.allSettled([
    ledgersRef.transaction((current: unknown) =>
      current === null ? { [key]: ledger } : undefined,
    ),
  ]);
  const stored = await ledgersRef.get();
  if (write.status === "rejected" && !stored.exists()) {
    throw write.reason;
  }
  return stored;
}

/**
 * The stored ledger records alone, from one read of `budgetLedgers`. Callers
 * that also need transactions read them once themselves and combine the two,
 * so the transactions subtree is never read twice per request.
 *
 * A user with nothing stored there gets the default ledger first. Records that
 * are stored but can't be read count as ledgers: nothing is created beside
 * them, so the list is empty when none can be read.
 */
export async function listLedgerRecords(uid: string): Promise<BudgetLedger[]> {
  const stored = await userRef(uid).child("budgetLedgers").get();
  const snapshot = stored.exists() ? stored : await createDefaultLedger(uid);
  if (!snapshot.exists()) {
    return [];
  }
  return parseCollection(
    "budgetLedgers",
    snapshot.val(),
    firebaseToBudgetLedger,
  );
}

export interface LedgerSummary extends BudgetLedger {
  cashBalance: number;
  investmentBalance: number;
  /** The ledger's most recent transaction; absent when it has none. */
  lastActivity?: LedgerActivity;
}

/**
 * The user's ledgers, for listing, each with fields derived from its
 * transactions. Reads the ledger records and the transactions subtree once.
 */
export async function listLedgers(uid: string): Promise<LedgerSummary[]> {
  const [ledgers, transactions] = await Promise.all([
    listLedgerRecords(uid),
    listAllTransactions(uid),
  ]);
  const activity = latestActivityByLedger(transactions);
  const transactionsByLedger = Map.groupBy(transactions, (tx) => tx.ledgerId);
  return ledgers.map((ledger) => {
    const { cashBalance, investmentBalance } = calculateLedgerBalance({
      ledger,
      transactions: transactionsByLedger.get(ledger.id) ?? [],
    });
    const lastActivity = activity[ledger.id];
    return {
      ...ledger,
      cashBalance,
      investmentBalance,
      ...(lastActivity && { lastActivity }),
    };
  });
}

/** The ledger, or `undefined` if there is none or it can't be read. */
export async function getLedger(
  uid: string,
  id: string,
): Promise<BudgetLedger | undefined> {
  const snapshot = await userRef(uid).child(`budgetLedgers/${id}`).get();
  if (!snapshot.exists()) {
    return undefined;
  }
  return readOrReport(id, () => firebaseToBudgetLedger(id, snapshot.val()));
}

export interface LedgerBalance {
  id: string;
  name: string;
  cashCap: number | undefined;
  cashBalance: number;
  investmentBalance: number;
}

export async function getLedgerBalance(
  uid: string,
  id: string,
): Promise<LedgerBalance | undefined> {
  const ledger = await getLedger(uid, id);
  if (!ledger) {
    return undefined;
  }
  const transactions = await listTransactions(uid, id);
  const { cashBalance, investmentBalance } = calculateLedgerBalance({
    ledger,
    transactions,
  });
  return {
    id: ledger.id,
    name: ledger.name,
    cashCap: ledger.cashCap,
    cashBalance,
    investmentBalance,
  };
}

/**
 * Adds a ledger at `key`, a validated key the client made, or at a new push
 * key. A caller passing a key first checks nothing is stored there
 * (`findExistingRecord`).
 */
export async function createLedger(
  uid: string,
  input: CreateLedgerInput,
  key?: string,
): Promise<BudgetLedger> {
  const root = userRef(uid);
  const id = key ?? root.child("budgetLedgers").push().key;
  if (!id) {
    throw new Error("Failed to generate ledger key");
  }
  const ledger = budgetLedgerToFirebase({
    name: input.name,
    cashCap: input.cashCap,
  });
  const starting = startingBalanceOf(input);
  const depositKey =
    starting === undefined
      ? undefined
      : root.child(`budgetLedgerTransactions/${id}`).push().key;
  // The ledger and its starting balance land together, or neither does.
  await root.update({
    [`budgetLedgers/${id}`]: ledger,
    ...(starting !== undefined && depositKey
      ? {
          [`budgetLedgerTransactions/${id}/${depositKey}`]:
            budgetLedgerTransactionToFirebase(starting),
        }
      : {}),
  });
  return { id, name: input.name, cashCap: input.cashCap };
}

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
  if (input.cashCap !== undefined) {
    if (input.changedOn === undefined) {
      throw new Error("changedOn is required when changing the cash cap");
    }
    updates.cashCap = input.cashCap ?? null;
    // Record the cap in force before the change under its day, so the days
    // before it keep settling with that cap. Only that day's entry is
    // written, so the rest of the history is never rewritten.
    const before = await getLedger(uid, id);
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
  await userRef(uid).child(`budgetLedgers/${id}`).update(updates);
}

export async function deleteLedger(uid: string, id: string): Promise<void> {
  await userRef(uid).update({
    [`budgetLedgers/${id}`]: null,
    [`budgetLedgerTransactions/${id}`]: null,
    [`budgetLedgerSavingsGoals/${id}`]: null,
  });
}
