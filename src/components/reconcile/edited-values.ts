import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import { ReconciliationExpenseType } from "@/lib/firebase/schema/reconciliation-expenses";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import { hasFixedAmount } from "@/lib/reconciliation/fixed-expenses";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/save-reconciliation";

import { RECONCILE_INVESTMENT_INPUTS_VIEW_COPY } from "./ReconcileInvestmentInputsView.copy";
import { RECONCILE_SAVED_ELSEWHERE_VIEW_COPY as COPY } from "./ReconcileSavedElsewhereView.copy";

/** A value edited on /reconcile; an amount is absent while it is blank. */
export interface EditedValue {
  entered: number | undefined;
  id: string;
  label: string;
  saved: number | undefined;
}

interface Named {
  id: string;
  name: string;
}

export interface EditedValuesOptions {
  accounts: Named[];
  cards: Named[];
  entries: ReconciliationEntryValues;
  expenses: ReconciliationExpense[];
  holdings: Named[];
  saved: Reconciliation | undefined;
  /** The saved copy the entries were edited from. */
  startedFrom: Reconciliation | undefined;
}

type Copy = ReconciliationEntryValues | undefined;

/**
 * The values edited since `startedFrom` that differ from the ones in `saved`. A
 * new kind of entry also has to be added to `keepEdits`, which merges them.
 */
export function editedValues({
  accounts,
  cards,
  entries,
  expenses,
  holdings,
  saved,
  startedFrom,
}: EditedValuesOptions): EditedValue[] {
  const enteredExpenses = expenses.filter(
    (expense) =>
      expense.type !== ReconciliationExpenseType.NotSetAside &&
      !hasFixedAmount(expense),
  );
  const fields: {
    id: string;
    label: string;
    read: (copy: Copy) => number | undefined;
  }[] = [
    ...accounts.map(({ id, name }) => ({
      id: `account-${id}`,
      label: name,
      read: (copy: Copy) => copy?.accountBalances[id],
    })),
    ...enteredExpenses.map(({ id, name }) => ({
      id: `expense-${id}`,
      label: name,
      read: (copy: Copy) => copy?.expenseAmounts[id],
    })),
    ...cards.flatMap(({ id, name }) => [
      {
        id: `card-statement-${id}`,
        label: COPY.statementBalance(name),
        read: (copy: Copy) => copy?.cardBalances[id]?.statementBalance,
      },
      {
        id: `card-total-${id}`,
        label: COPY.totalBalance(name),
        read: (copy: Copy) => copy?.cardBalances[id]?.totalBalance,
      },
    ]),
    ...holdings.map(({ id, name }) => ({
      id: `holding-${id}`,
      label: name,
      read: (copy: Copy) => copy?.holdingBalances[id],
    })),
    {
      id: "already-invested",
      label: RECONCILE_INVESTMENT_INPUTS_VIEW_COPY.alreadyInvestedLabel,
      read: (copy: Copy) => copy?.alreadyInvestedThisMonth ?? 0,
    },
  ];
  return fields
    .map(({ id, label, read }) => ({
      entered: read(entries),
      id,
      label,
      saved: read(saved),
      startedFrom: read(startedFrom),
    }))
    .filter(
      (value) =>
        value.entered !== value.startedFrom && value.entered !== value.saved,
    )
    .map(({ entered, id, label, saved: savedAmount }) => ({
      entered,
      id,
      label,
      saved: savedAmount,
    }));
}
