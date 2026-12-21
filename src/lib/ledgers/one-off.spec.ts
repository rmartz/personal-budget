import { describe, expect, it } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { assertOneOffAllowed, assertOneOffEdit } from "@/lib/ledgers/one-off";

const deposit = BudgetLedgerTransactionType.Deposit;

describe("assertOneOffAllowed", () => {
  it("allows a plain one-off deposit", () => {
    expect(() => {
      assertOneOffAllowed({ type: deposit, oneOff: true });
    }).not.toThrow();
  });

  it("refuses a one-off expense", () => {
    expect(() => {
      assertOneOffAllowed({
        type: BudgetLedgerTransactionType.Expense,
        oneOff: true,
      });
    }).toThrow("Only a deposit can be one-off");
  });

  it("refuses a one-off earmark", () => {
    expect(() => {
      assertOneOffAllowed({ type: deposit, goalId: "italy", oneOff: true });
    }).toThrow("earmarked");
  });

  it("refuses a one-off transfer in", () => {
    expect(() => {
      assertOneOffAllowed({
        type: deposit,
        goalId: "italy",
        transferId: "t1",
        oneOff: true,
      });
    }).toThrow("transfer");
  });

  it("allows an earmark that is not one-off", () => {
    expect(() => {
      assertOneOffAllowed({ type: deposit, goalId: "italy" });
    }).not.toThrow();
  });
});

describe("assertOneOffEdit", () => {
  const plain = { type: deposit };

  it("allows marking a plain deposit", () => {
    expect(() => {
      assertOneOffEdit(plain, { oneOff: true });
    }).not.toThrow();
  });

  it("refuses marking an earmarked deposit", () => {
    expect(() => {
      assertOneOffEdit({ type: deposit, goalId: "italy" }, { oneOff: true });
    }).toThrow("earmarked");
  });

  it("refuses earmarking a one-off deposit that keeps its mark", () => {
    expect(() => {
      assertOneOffEdit(
        { type: deposit, oneOff: true },
        { earmarkGoalId: "italy" },
      );
    }).toThrow("earmarked");
  });

  it("allows earmarking a deposit while clearing its mark", () => {
    expect(() => {
      assertOneOffEdit(
        { type: deposit, oneOff: true },
        { earmarkGoalId: "italy", oneOff: null },
      );
    }).not.toThrow();
  });

  it("allows marking a deposit while taking off its earmark", () => {
    expect(() => {
      assertOneOffEdit(
        { type: deposit, goalId: "italy" },
        { earmarkGoalId: null, oneOff: true },
      );
    }).not.toThrow();
  });

  it("refuses marking an expense", () => {
    expect(() => {
      assertOneOffEdit(
        { type: BudgetLedgerTransactionType.Expense },
        { oneOff: true },
      );
    }).toThrow("Only a deposit");
  });

  it("leaves an edit that changes neither alone", () => {
    expect(() => {
      assertOneOffEdit({ type: deposit, goalId: "italy", oneOff: true }, {});
    }).not.toThrow();
  });
});
