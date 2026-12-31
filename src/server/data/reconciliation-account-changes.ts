import { z } from "zod";

import {
  type AccountRole,
  ROLES_ON_DELETE,
  rolesLeaving,
} from "@/lib/accounts/account-roles";
import type { UpdateAccountBody } from "@/lib/accounts/schema";
import { getAdminDatabase } from "@/lib/firebase/admin";
import { storedCollection } from "@/lib/firebase/schema/parse-collection";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { billReferenceClears } from "@/server/data/bill-reference-clears";

/**
 * Changes to a cash account that reach past it: a tier change or a delete
 * also clears what names the account for a role it gives up, in the same
 * write, so no Bill or card points at an account that can't fill it. A
 * delete also clears the holdings that settle through it (#1186), which then
 * settle through the month's inferred trade account. Only an Everyday account
 * can be the chosen Primary (#1212), so a delete or a move out of Everyday
 * clears that choice, and Reconcile infers the Primary again.
 * Months saved with the account keep its balances.
 */

function userRef(uid: string) {
  return getAdminDatabase().ref(`users/${uid}`);
}

// All that clearing needs of a record, so one that is unreadable for another
// reason is still cleared.
const ReferencesSchema = z.object({
  payingAccountId: z.string().optional(),
  reserveAccountId: z.string().optional(),
});

function clearsIn(
  path: string,
  value: unknown,
  accountId: string,
  roles: readonly AccountRole[],
): Record<string, null> {
  const fields = [
    ...(roles.includes("paying") ? (["payingAccountId"] as const) : []),
    ...(roles.includes("reserve") ? (["reserveAccountId"] as const) : []),
  ];
  const clears: Record<string, null> = {};
  for (const [id, record] of Object.entries(storedCollection(path, value))) {
    const references = ReferencesSchema.safeParse(record).data;
    for (const field of fields) {
      if (references?.[field] === accountId) {
        clears[`${path}/${id}/${field}`] = null;
      }
    }
  }
  return clears;
}

async function referenceClears(
  uid: string,
  accountId: string,
  roles: readonly AccountRole[],
): Promise<Record<string, null>> {
  if (roles.length === 0) return {};
  const [bills, cards] = await Promise.all([
    roles.includes("paying")
      ? billReferenceClears(uid, "payingAccountId", accountId)
      : {},
    userRef(uid).child("creditCards").get(),
  ]);
  return {
    ...bills,
    ...clearsIn("creditCards", cards.val(), accountId, roles),
  };
}

// The chosen Primary account (#1212), cleared when it names this account.
async function primaryClears(
  uid: string,
  accountId: string,
): Promise<Record<string, null>> {
  const path = "settings/primaryAccountId";
  const chosen = await userRef(uid).child(path).get();
  return chosen.val() === accountId ? { [path]: null } : {};
}

const StoredTierSchema = z.object({ tier: z.enum(ReconciliationAccountTier) });

/**
 * Updates the account's name, tier and reserve; a missing `targetFloat`
 * removes the stored one. `false` if there is no such account.
 */
export async function updateReconciliationAccount(
  uid: string,
  id: string,
  { name, targetFloat, tier }: UpdateAccountBody,
): Promise<boolean> {
  const snapshot = await userRef(uid)
    .child(`reconciliationAccounts/${id}`)
    .get();
  if (!snapshot.exists()) return false;
  const from = StoredTierSchema.safeParse(snapshot.val()).data?.tier;
  const path = `reconciliationAccounts/${id}`;
  await userRef(uid).update({
    [`${path}/name`]: name,
    // RTDB deletes a key written as null.
    [`${path}/targetFloat`]: targetFloat ?? null,
    [`${path}/tier`]: tier,
    ...(await referenceClears(uid, id, rolesLeaving(from, tier))),
    ...(tier === ReconciliationAccountTier.ShortTerm
      ? {}
      : await primaryClears(uid, id)),
  });
  return true;
}

const SettlementSchema = z.object({
  settlementAccountId: z.string().optional(),
});

// Any cash account can settle a holding's trades, so only a delete clears it.
async function settlementClears(
  uid: string,
  accountId: string,
): Promise<Record<string, null>> {
  const path = "investmentAccounts";
  const holdings = await userRef(uid).child(path).get();
  const clears: Record<string, null> = {};
  for (const [id, record] of Object.entries(
    storedCollection(path, holdings.val()),
  )) {
    if (
      SettlementSchema.safeParse(record).data?.settlementAccountId === accountId
    ) {
      clears[`${path}/${id}/settlementAccountId`] = null;
    }
  }
  return clears;
}

/** Deletes the account and clears everything that names it. */
export async function deleteReconciliationAccount(
  uid: string,
  id: string,
): Promise<void> {
  const [references, settlements, primary] = await Promise.all([
    referenceClears(uid, id, ROLES_ON_DELETE),
    settlementClears(uid, id),
    primaryClears(uid, id),
  ]);
  await userRef(uid).update({
    [`reconciliationAccounts/${id}`]: null,
    ...references,
    ...settlements,
    ...primary,
  });
}
