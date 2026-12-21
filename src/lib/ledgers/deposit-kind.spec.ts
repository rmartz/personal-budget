import { describe, expect, it } from "vitest";

import {
  BudgetLedgerTransactionType,
  type EnteredDepositKind,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  assertDepositKindAllowed,
  assertDepositKindEdit,
} from "@/lib/ledgers/deposit-kind";

const deposit = BudgetLedgerTransactionType.Deposit;

// What a caller past the types could still send.
const startingBalance = "startingBalance" as unknown as EnteredDepositKind;

describe("assertDepositKindAllowed", () => {
  it("allows a plain one-off deposit", () => {
    expect(() => {
      assertDepositKindAllowed({ type: deposit, kind: "oneOff" });
    }).not.toThrow();
  });

  it("refuses unmarking a starting balance", () => {
    expect(() => {
      assertDepositKindEdit(
        { type: deposit, kind: startingBalance },
        { kind: null },
      );
    }).toThrow("starting balance");
  });

  it("refuses earmarking a starting balance", () => {
    expect(() => {
      assertDepositKindEdit(
        { type: deposit, kind: startingBalance },
        { earmarkGoalId: "goal-1" },
      );
    }).toThrow("starting balance");
  });

  it("refuses a starting balance from a caller", () => {
    expect(() => {
      assertDepositKindAllowed({ type: deposit, kind: startingBalance });
    }).toThrow("starting balance");
  });

  it("refuses a one-off expense", () => {
    expect(() => {
      assertDepositKindAllowed({
        type: BudgetLedgerTransactionType.Expense,
        kind: "oneOff",
      });
    }).toThrow("Only a deposit can be one-off");
  });

  it("refuses a one-off earmark", () => {
    expect(() => {
      assertDepositKindAllowed({
        type: deposit,
        goalId: "italy",
        kind: "oneOff",
      });
    }).toThrow("earmarked");
  });

  it("refuses a one-off transfer in", () => {
    expect(() => {
      assertDepositKindAllowed({
        type: deposit,
        goalId: "italy",
        transferId: "t1",
        kind: "oneOff",
      });
    }).toThrow("transfer");
  });

  it("allows an earmark that is not one-off", () => {
    expect(() => {
      assertDepositKindAllowed({ type: deposit, goalId: "italy" });
    }).not.toThrow();
  });
});

describe("assertDepositKindEdit", () => {
  const plain = { type: deposit };

  it("allows marking a plain deposit", () => {
    expect(() => {
      assertDepositKindEdit(plain, { kind: "oneOff" });
    }).not.toThrow();
  });

  it("refuses a starting balance from a caller", () => {
    expect(() => {
      assertDepositKindEdit(plain, { kind: startingBalance });
    }).toThrow("starting balance");
  });

  it("refuses marking an earmarked deposit", () => {
    expect(() => {
      assertDepositKindEdit(
        { type: deposit, goalId: "italy" },
        { kind: "oneOff" },
      );
    }).toThrow("earmarked");
  });

  it("refuses earmarking a one-off deposit that keeps its mark", () => {
    expect(() => {
      assertDepositKindEdit(
        { type: deposit, kind: "oneOff" },
        { earmarkGoalId: "italy" },
      );
    }).toThrow("earmarked");
  });

  it("allows earmarking a deposit while clearing its mark", () => {
    expect(() => {
      assertDepositKindEdit(
        { type: deposit, kind: "oneOff" },
        { earmarkGoalId: "italy", kind: null },
      );
    }).not.toThrow();
  });

  it("allows marking a deposit while taking off its earmark", () => {
    expect(() => {
      assertDepositKindEdit(
        { type: deposit, goalId: "italy" },
        { earmarkGoalId: null, kind: "oneOff" },
      );
    }).not.toThrow();
  });

  it("refuses marking an expense", () => {
    expect(() => {
      assertDepositKindEdit(
        { type: BudgetLedgerTransactionType.Expense },
        { kind: "oneOff" },
      );
    }).toThrow("Only a deposit");
  });

  it("leaves an edit that changes neither alone", () => {
    expect(() => {
      assertDepositKindEdit(
        { type: deposit, goalId: "italy", kind: "oneOff" },
        {},
      );
    }).not.toThrow();
  });
});
