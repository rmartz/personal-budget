/**
 * Reading and changing a user's whole data (`StoredUserData`) inside one
 * transaction over it (`runUserDataTransaction`).
 */
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import type { StoredUserData } from "@/lib/user-data";

/** One ledger's stored transactions, read, and every key stored there. */
export function ledgerTransactionsIn(data: StoredUserData, ledgerId: string) {
  const path = `budgetLedgerTransactions/${ledgerId}`;
  const stored = data.budgetLedgerTransactions?.[ledgerId] ?? {};
  return {
    ids: new Set(Object.keys(stored)),
    stored,
    transactions: parseCollection(path, stored, (id, entry) =>
      firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
    ),
  };
}

/**
 * `data` with each of `writes` applied: a path relative to the user's data,
 * `/`-separated, set to its value, or removed for `null`. Each object on a
 * path is copied, never changed in place, so `data` is left as it was.
 */
export function withPathWrites(
  data: StoredUserData,
  writes: Record<string, unknown>,
): StoredUserData {
  let result: Record<string, unknown> = data;
  for (const [path, value] of Object.entries(writes)) {
    result = withPathWrite(result, path.split("/"), value);
  }
  return result;
}

function withPathWrite(
  node: Record<string, unknown>,
  [key, ...rest]: string[],
  value: unknown,
): Record<string, unknown> {
  if (key === undefined) return node;
  if (rest.length === 0) {
    return value === null
      ? Object.fromEntries(Object.entries(node).filter(([k]) => k !== key))
      : { ...node, [key]: value };
  }
  const copy = { ...node };
  const child = node[key];
  copy[key] = withPathWrite(
    typeof child === "object" && child !== null
      ? (child as Record<string, unknown>)
      : {},
    rest,
    value,
  );
  return copy;
}
