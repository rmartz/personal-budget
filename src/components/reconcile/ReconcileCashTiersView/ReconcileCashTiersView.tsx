"use client";

import { ChevronRight } from "lucide-react";
import { useId, useState } from "react";

import { InfoTooltip } from "@/components/info-tooltip";
import { RECONCILE_CASH_TIERS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileCashTiersView/ReconcileCashTiersView.copy";
import { compareAccountsCreated } from "@/lib/accounts/account-order";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";
import type { AccountTarget } from "@/lib/reconciliation/account-target-types";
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
  /** What Everyday holds for each account's Bills. Absent once closed. */
  billTotals?: Record<string, number>;
  /** The card statements each account pays. Absent for a closed month. */
  cardTotals?: Record<string, number>;
  /** The id of a note that describes the list, such as the gap note. */
  describedBy?: string;
  primaryAccountId?: string;
  /**
   * The primary account was worked out rather than chosen (#1212). Absent on
   * a month closed before it was stored, when every primary was worked out.
   */
  primaryInferred?: boolean;
  /** The cards' pending charges each account holds. Absent once closed. */
  reserveTotals?: Record<string, number>;
  tiers: CashTier[];
}

const AMOUNT_CELL = "py-1 pl-2 text-right last:pr-2";

/**
 * The cash tiers' current balances and targets, as a table. A tier with
 * accounts has a button that shows them, each with its balance and its target.
 * Tiers start collapsed. A collapsible panel
 * can't hold table rows, so the button shows and hides the rows itself. A tier
 * and its accounts share one alternate shade, so opening one changes no other.
 */
export function ReconcileCashTiersView({
  accountBalances,
  accounts,
  accountTargets,
  billTotals = {},
  cardTotals = {},
  describedBy,
  primaryAccountId,
  primaryInferred = true,
  reserveTotals = {},
  tiers,
}: ReconcileCashTiersViewProps) {
  const [open, setOpen] = useState<ReadonlySet<ReconciliationAccountTier>>(
    new Set(),
  );
  const rowsId = useId();
  const nameOf = (id: string) =>
    accounts.find((a) => a.id === id)?.name ?? COPY.deletedAccount;
  const format = (amount: number) => formatCurrency(amount);
  /**
   * What an account's target counts, a line for each sum over $0. Only Everyday
   * pays Bills and statements; any tier can hold the cards' pending charges.
   */
  const holdsOf = ({ accountId, tier }: AccountTarget): string[] => {
    const isEveryday = tier === ReconciliationAccountTier.ShortTerm;
    const cards = isEveryday ? (cardTotals[accountId] ?? 0) : 0;
    const bills = isEveryday ? (billTotals[accountId] ?? 0) : 0;
    const reserve = reserveTotals[accountId] ?? 0;
    return [
      ...(cards > 0 ? [COPY.creditCards({ amount: format(cards) })] : []),
      ...(bills > 0 ? [COPY.bills({ amount: format(bills) })] : []),
      ...(reserve > 0
        ? [COPY.creditCardReserve({ amount: format(reserve) })]
        : []),
    ];
  };
  const toggle = (tier: ReconciliationAccountTier) => {
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(tier)) next.add(tier);
      return next;
    });
  };

  return (
    <table
      aria-describedby={describedBy}
      className="-mx-2 w-[calc(100%+1rem)] text-sm"
    >
      <thead className="text-left text-muted-foreground">
        <tr>
          <th className="py-1 pl-2 font-normal">{COPY.tier}</th>
          <th className="py-1 text-right font-normal">{COPY.current}</th>
          <th className="py-1 pr-2 text-right font-normal">{COPY.target}</th>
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
          <tbody
            key={tier.tier}
            // The table sits on the page, not in a card.
            className="alternating-row [--row-color:var(--background)]"
          >
            <tr className="border-t">
              <td className="py-1 pl-2">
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
                    <td className="py-1 pl-7">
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
                      {holdsOf(target).map((line) => (
                        <span
                          key={line}
                          className="block text-xs text-muted-foreground"
                        >
                          {line}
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
