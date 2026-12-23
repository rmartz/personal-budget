import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { currencyFormatter } from "@/lib/formatters";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";
import {
  accountBuyFunding,
  buyFunding,
  transfersNeedSale,
} from "@/lib/reconciliation/trade-funding";

export interface TradeNoteInputs {
  accountBalances: Record<string, number | undefined>;
  accounts: Pick<ReconciliationAccount, "id" | "name">[];
  result: ReconciliationResult;
}

/**
 * A sentence for each holding whose entered balance leaves out trades
 * recorded since (#1210), so its figures can be squared with the balance. A
 * holding removed since the month closed has no name to give.
 */
export function recordedHoldingNote(
  holdings: Pick<InvestmentAccount, "id" | "name">[],
  result: ReconciliationResult,
): string[] {
  return (result.recordedHoldingTrades ?? []).flatMap(
    ({ amount, holdingId }) => {
      const holding = holdings.find((h) => h.id === holdingId)?.name;
      return holding === undefined
        ? []
        : [
            COPY.recordedIntoHoldingHint[amount > 0 ? "buy" : "sell"]({
              amount: currencyFormatter.format(Math.abs(amount)),
              holding,
            }),
          ];
    },
  );
}

/**
 * The note under the cash tiers on the month's trade, as whole sentences.
 * A buy names each account it comes out of with its part and whether that
 * account's own cash covers it (#1186); a month closed before that, or one
 * naming an account that is gone, names Long-term cash instead. A sale
 * split over several accounts (#1193) names each account and its part; one
 * going into a single account names it, and a month that names none, or an
 * account that is gone, names Long-term cash. Each account counting trades
 * recorded since its balance was entered says so first (#1210).
 */
export function tradeNote(inputs: TradeNoteInputs): string[] {
  return [...recordedNote(inputs), ...recommendedNote(inputs)];
}

/**
 * A sentence for each account whose entered balance leaves out trades
 * recorded since (#1210), so its figures can be squared with the balance.
 */
function recordedNote({ accounts, result }: TradeNoteInputs): string[] {
  // An account removed since the month closed has no name to give.
  return (result.recordedSettlements ?? []).flatMap(({ accountId, amount }) => {
    const account = accounts.find((a) => a.id === accountId)?.name;
    return account === undefined
      ? []
      : [
          COPY.recordedIntoAccountHint[amount > 0 ? "buy" : "sell"]({
            account,
            amount: currencyFormatter.format(Math.abs(amount)),
          }),
        ];
  });
}

function recommendedNote({
  accountBalances,
  accounts,
  result,
}: TradeNoteInputs): string[] {
  const trade = toCents(result.recommendedInvestment);
  const amount = currencyFormatter.format(Math.abs(trade));
  const parts = (result.tradeSettlements ?? []).map((settlement) => ({
    ...settlement,
    account: accounts.find((a) => a.id === settlement.accountId)?.name,
  }));
  const partsNamed =
    parts.length > 0 && parts.every((p) => p.account !== undefined);
  if (trade > 0) {
    if (!partsNamed) {
      return [COPY.buyHint[buyFunding(result)](amount)];
    }
    return [
      ...parts.map((part) =>
        COPY.buyFromAccountHint[
          accountBuyFunding({
            accountId: part.accountId,
            amount: part.amount,
            // After the recorded trades its balance doesn't include yet.
            balance:
              (accountBalances[part.accountId] ?? 0) -
              (result.recordedSettlements?.find(
                (r) => r.accountId === part.accountId,
              )?.amount ?? 0),
            transfers: result.accountTransfers ?? [],
          })
        ]({
          account: part.account ?? "",
          amount: currencyFormatter.format(part.amount),
        }),
      ),
      COPY.buyTargetsNote,
    ];
  }
  if (trade === 0) return [];
  const sellOrder = transfersNeedSale(result)
    ? "beforeTransfers"
    : "inAnyOrder";
  if (partsNamed && parts.length > 1) {
    return [
      ...parts.map((part) =>
        COPY.sellIntoAccountPart({
          account: part.account ?? "",
          amount: currencyFormatter.format(Math.abs(part.amount)),
        }),
      ),
      COPY.sellSplitNote[sellOrder],
    ];
  }
  // Named when the month says which account the sale goes into and it still
  // exists; otherwise by its tier, as months closed before accounts were.
  const tradeAccount = partsNamed
    ? parts[0]?.account
    : accounts.find((a) => a.id === result.tradeAccountId)?.name;
  return [
    tradeAccount === undefined
      ? COPY.sellHint[sellOrder](amount)
      : COPY.sellIntoAccountHint[sellOrder]({ account: tradeAccount, amount }),
  ];
}
