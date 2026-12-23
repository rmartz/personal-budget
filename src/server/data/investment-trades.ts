import { getAdminDatabase } from "@/lib/firebase/admin";
import {
  firebaseToInvestmentTrade,
  type InvestmentTrade,
} from "@/lib/firebase/schema/investment-trades";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";

/**
 * Every investment trade the user recorded (#1080), over the Firebase Admin
 * SDK. A trade that can't be read is left out and reported, as every
 * collection's is, which keeps a month it would count in from closing.
 */
export async function listInvestmentTrades(
  uid: string,
): Promise<InvestmentTrade[]> {
  const snapshot = await getAdminDatabase()
    .ref(`users/${uid}/investmentTrades`)
    .get();
  if (!snapshot.exists()) {
    return [];
  }
  return parseCollection(
    "investmentTrades",
    snapshot.val(),
    firebaseToInvestmentTrade,
  );
}
