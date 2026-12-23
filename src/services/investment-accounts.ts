import {
  get,
  getDatabase,
  push,
  ref,
  remove,
  set,
  update,
} from "firebase/database";

import { getClientApp } from "@/lib/firebase/client";
import type { NewSetupRecord } from "@/lib/firebase/schema/created-month";
import {
  type FirebaseInvestmentAccount,
  firebaseToInvestmentAccount,
  type InvestmentAccount,
  investmentAccountToFirebase,
} from "@/lib/firebase/schema/investments";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";

function db() {
  return getDatabase(getClientApp());
}

function investmentAccountsRef(uid: string) {
  return ref(db(), `users/${uid}/investmentAccounts`);
}

function investmentAccountRef(uid: string, id: string) {
  return ref(db(), `users/${uid}/investmentAccounts/${id}`);
}

export async function getInvestmentAccounts(
  uid: string,
): Promise<InvestmentAccount[]> {
  const snapshot = await get(investmentAccountsRef(uid));
  if (!snapshot.exists()) {
    return [];
  }
  return parseCollection(
    "investmentAccounts",
    snapshot.val(),
    firebaseToInvestmentAccount,
  );
}

export async function createInvestmentAccount(
  uid: string,
  data: NewSetupRecord<InvestmentAccount>,
): Promise<InvestmentAccount> {
  const newRef = push(investmentAccountsRef(uid));
  if (!newRef.key) {
    throw new Error("Failed to generate investment account key");
  }
  await set(newRef, investmentAccountToFirebase(data));
  return { id: newRef.key, ...data };
}

export async function updateInvestmentAccount(
  uid: string,
  id: string,
  data: Partial<Omit<InvestmentAccount, "id">>,
): Promise<void> {
  const updates: Partial<
    Omit<FirebaseInvestmentAccount, "settlementAccountId"> & {
      settlementAccountId: string | null;
    }
  > = {};
  // Passed as undefined, the settlement account is cleared: RTDB removes a key
  // set to null.
  if ("settlementAccountId" in data) {
    updates.settlementAccountId = data.settlementAccountId ?? null;
  }
  if (data.name !== undefined) {
    updates.name = data.name;
  }
  if (data.targetPercent !== undefined) {
    updates.targetPercent = data.targetPercent;
  }
  await update(investmentAccountRef(uid, id), updates);
}

export async function deleteInvestmentAccount(
  uid: string,
  id: string,
): Promise<void> {
  await remove(investmentAccountRef(uid, id));
}
