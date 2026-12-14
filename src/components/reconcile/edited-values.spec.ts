import { describe, expect, it } from "vitest";

import {
  type ReconciliationExpense,
  ReconciliationExpenseType,
} from "@/lib/firebase/schema/reconciliation-expenses";
import { makeReconciliation } from "@/lib/reconciliation/fixtures";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/save-reconciliation";

import { editedValues } from "./edited-values";
import { RECONCILE_INVESTMENT_INPUTS_VIEW_COPY } from "./ReconcileInvestmentInputsView.copy";
import { RECONCILE_SAVED_ELSEWHERE_VIEW_COPY as COPY } from "./ReconcileSavedElsewhereView.copy";

function makeExpense(
  overrides: Partial<ReconciliationExpense> = {},
): ReconciliationExpense {
  return {
    id: "electric",
    name: "Electric",
    type: ReconciliationExpenseType.StatementBalance,
    typicalAmount: 120,
    ...overrides,
  };
}

const opened = makeReconciliation({
  accountBalances: { checking: 10 },
  alreadyInvestedThisMonth: 11,
  cardBalances: { visa: { statementBalance: 12, totalBalance: 13 } },
  expenseAmounts: { electric: 14 },
  holdingBalances: { fund: 15 },
});

function changesFor(
  entries: Partial<ReconciliationEntryValues>,
  saved = opened,
  expenses = [makeExpense()],
) {
  return editedValues({
    accounts: [{ id: "checking", name: "Checking" }],
    cards: [{ id: "visa", name: "Visa" }],
    entries: { ...opened, ...entries },
    expenses,
    holdings: [{ id: "fund", name: "Index fund" }],
    saved,
    startedFrom: opened,
  }).map(({ entered, label, saved: savedAmount }) => [
    label,
    entered,
    savedAmount,
  ]);
}

describe("editedValues", () => {
  it.each([
    ["an account", { accountBalances: { checking: 50 } }, ["Checking", 50, 10]],
    ["an expense", { expenseAmounts: { electric: 51 } }, ["Electric", 51, 14]],
    [
      "a card's statement balance",
      { cardBalances: { visa: { statementBalance: 52, totalBalance: 13 } } },
      [COPY.statementBalance("Visa"), 52, 12],
    ],
    [
      "a card's total balance",
      { cardBalances: { visa: { statementBalance: 12, totalBalance: 53 } } },
      [COPY.totalBalance("Visa"), 53, 13],
    ],
    ["a holding", { holdingBalances: { fund: 54 } }, ["Index fund", 54, 15]],
    [
      "the amount already invested",
      { alreadyInvestedThisMonth: 55 },
      [RECONCILE_INVESTMENT_INPUTS_VIEW_COPY.alreadyInvestedLabel, 55, 11],
    ],
    ["a cleared value", { accountBalances: {} }, ["Checking", undefined, 10]],
  ])("lists %s", (_name, entries, expected) => {
    expect(changesFor(entries)).toEqual([expected]);
  });

  const newer = { ...opened, accountBalances: { checking: 20 } };

  it("leaves out a value changed only elsewhere", () => {
    expect(changesFor({}, newer)).toEqual([]);
  });

  it("leaves out an edit that matches the newer copy", () => {
    expect(changesFor({ accountBalances: { checking: 20 } }, newer)).toEqual(
      [],
    );
  });

  it.each([
    ["a fixed expense", { isFixed: true }],
    [
      "an expense that isn't set aside",
      { type: ReconciliationExpenseType.NotSetAside },
    ],
  ])("leaves out %s", (_name, overrides) => {
    expect(
      changesFor({ expenseAmounts: { electric: 51 } }, opened, [
        makeExpense(overrides),
      ]),
    ).toEqual([]);
  });
});
