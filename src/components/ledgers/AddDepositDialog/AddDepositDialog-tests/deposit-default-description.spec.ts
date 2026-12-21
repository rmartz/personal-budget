import { describe, expect, it } from "vitest";

import {
  ADD_DEPOSIT_DIALOG_COPY,
  depositDefaultDescriptionFor,
} from "@/components/ledgers/AddDepositDialog";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

describe("depositDefaultDescriptionFor", () => {
  it("gives a plain deposit the default", () => {
    expect(
      depositDefaultDescriptionFor({
        type: BudgetLedgerTransactionType.Deposit,
      }),
    ).toEqual({
      defaultDescription: ADD_DEPOSIT_DIALOG_COPY.defaultDescription,
    });
  });

  it("gives an expense none", () => {
    expect(
      depositDefaultDescriptionFor({
        type: BudgetLedgerTransactionType.Expense,
      }),
    ).toEqual({});
  });

  it("gives a moved goal's transfer in none", () => {
    expect(
      depositDefaultDescriptionFor({
        type: BudgetLedgerTransactionType.Deposit,
        transferId: "move-1",
      }),
    ).toEqual({});
  });
});
