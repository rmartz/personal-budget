import { getTransactions, updateTransaction } from "@/services/transactions";

/**
 * Changes only the amount of a Bill's payment (#1291), keeping the day and
 * description it has in its Ledger now, which may have changed since the page
 * was read. The amount is the payment's actual cost, even at the figure its
 * Bill estimated (#1375). False, with nothing saved, when the payment has gone:
 * it was skipped or its Bill's schedule changed meanwhile.
 */
export async function updatePaymentAmount(
  uid: string,
  ledgerId: string,
  id: string,
  amount: number,
): Promise<boolean> {
  const stored = (await getTransactions(uid, ledgerId)).find(
    (tx) => tx.id === id,
  );
  if (stored === undefined) return false;
  const { date, description } = stored;
  await updateTransaction(uid, ledgerId, id, {
    amount,
    date,
    description,
    isActualAmount: true,
  });
  return true;
}
