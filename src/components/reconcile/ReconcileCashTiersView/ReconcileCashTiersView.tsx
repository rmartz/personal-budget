"use client";

import { ChevronRight } from "lucide-react";
import { useId, useState } from "react";

import { CARD_PAYMENT_COPY } from "@/components/credit-cards/copy";
import { InfoTooltip } from "@/components/info-tooltip";
import { RECONCILE_CASH_TIERS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileCashTiersView/ReconcileCashTiersView.copy";
import { compareAccountsCreated } from "@/lib/accounts/account-order";
import type {
  ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { currencyFormatter } from "@/lib/formatters";
import type { AccountTarget } from "@/lib/reconciliation/account-target-types";
import type { CardPayment } from "@/lib/reconciliation/card-payments";
import { cn } from "@/lib/utils";

export interface CashTier {
  current: number;
  label: string;
  target: number;
  tier: ReconciliationAccountTier;
}

export interface ReconcileCashTiersViewProps {
  /** Entered balances by account id; absent where none was entered. */
  accountBalances: Record<string, number | undefined>;
  /** Names by id: the month's accounts, or a closed month's snapshot rows. */
  accounts: Pick<ReconciliationAccount, "id" | "name">[];
  /**
   * Each account's share of its tier's target. Absent for a month closed
   * before it was stored, whose tiers don't expand.
   */
  accountTargets?: AccountTarget[];
  /**
   * Each card's statement on the account that pays it, listed under that
   * account (#1211). Absent for a closed month.
   */
  cardPayments?: CardPayment[];
  /** The id of a note that describes the list, such as the gap note. */
  describedBy?: string;
  primaryAccountId?: string;
  /**
   * The primary account was worked out rather than chosen (#1212). Absent on
   * a month closed before it was stored, when every primary was worked out.
   */
  primaryInferred?: boolean;
  tiers: CashTier[];
}

const AMOUNT_CELL = "py-1 text-right tabular-nums";

/**
 * The cash tiers' current balances and targets, as a table. A tier with
 * accounts has a button that shows them, each with its balance and its target.
 * Tiers start collapsed. A collapsible panel
 * can't hold table rows, so the button shows and hides the rows itself.
 */
export function ReconcileCashTiersView({
  accountBalances,
  accounts,
  accountTargets,
  cardPayments = [],
  describedBy,
  primaryAccountId,
  primaryInferred = true,
  tiers,
}: ReconcileCashTiersViewProps) {
  const [open, setOpen] = useState<ReadonlySet<ReconciliationAccountTier>>(
    new Set(),
  );
  const rowsId = useId();
  const nameOf = (id: string) =>
    accounts.find((a) => a.id === id)?.name ?? COPY.deletedAccount;
  const format = (amount: number) => currencyFormatter.format(amount);
  const toggle = (tier: ReconciliationAccountTier) => {
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(tier)) next.add(tier);
      return next;
    });
  };

  return (
    <table aria-describedby={describedBy} className="w-full text-sm">
      <thead className="text-left text-muted-foreground">
        <tr>
          <th className="py-1 font-normal">{COPY.tier}</th>
          <th className="py-1 text-right font-normal">{COPY.current}</th>
          <th className="py-1 text-right font-normal">{COPY.target}</th>
        </tr>
      </thead>
      {tiers.map((tier) => {
        // Oldest first, as the Accounts page lists a type's accounts.
        const tierAccounts = (accountTargets ?? [])
          .filter((t) => t.tier === tier.tier)
          .toSorted((a, b) => compareAccountsCreated(a.accountId, b.accountId));
        const isOpen = open.has(tier.tier);
        const rowId = (accountId: string) => `${rowsId}-${accountId}`;
        return (
          <tbody key={tier.tier}>
            <tr className="border-t">
              <td className="py-1">
                {tierAccounts.length === 0 ? (
                  tier.label
                ) : (
                  <button
                    type="button"
                    // The rows exist only while open, so only then are
                    // they named.
                    aria-controls={
                      isOpen
                        ? tierAccounts.map((t) => rowId(t.accountId)).join(" ")
                        : undefined
                    }
                    aria-expanded={isOpen}
                    className="flex items-center gap-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => {
                      toggle(tier.tier);
                    }}
                  >
                    <ChevronRight
                      aria-hidden="true"
                      className={cn(
                        "size-4 transition-transform",
                        isOpen && "rotate-90",
                      )}
                    />
                    {tier.label}
                  </button>
                )}
              </td>
              <td className={AMOUNT_CELL}>{format(tier.current)}</td>
              <td className={AMOUNT_CELL}>{format(tier.target)}</td>
            </tr>
            {isOpen &&
              tierAccounts.map((target) => {
                const balance = accountBalances[target.accountId];
                return (
                  <tr key={target.accountId} id={rowId(target.accountId)}>
                    <td className="py-1 pl-5">
                      <span>{nameOf(target.accountId)}</span>
                      {target.accountId === primaryAccountId && (
                        <>
                          {" "}
                          <InfoTooltip
                            className="text-muted-foreground"
                            label={
                              primaryInferred
                                ? COPY.primaryInferredHint
                                : COPY.primaryHint
                            }
                          >
                            {primaryInferred
                              ? COPY.primaryInferred
                              : COPY.primary}
                          </InfoTooltip>
                        </>
                      )}
                      {cardPayments
                        .filter(
                          (p) =>
                            p.accountId === target.accountId && p.amount > 0,
                        )
                        .map((payment) => (
                          <span
                            key={payment.cardId}
                            className="block text-xs text-muted-foreground"
                          >
                            {CARD_PAYMENT_COPY.statementPayment({
                              amount: format(payment.amount),
                              card: payment.name,
                              dueDay: payment.dueDay,
                            })}
                          </span>
                        ))}
                    </td>
                    <td className={AMOUNT_CELL}>
                      {balance === undefined ? COPY.noBalance : format(balance)}
                    </td>
                    <td className={AMOUNT_CELL}>{format(target.target)}</td>
                  </tr>
                );
              })}
          </tbody>
        );
      })}
    </table>
  );
}
