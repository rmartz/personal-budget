import { describe, expect, it } from "vitest";

import {
  amountToSave,
  type BillAmountEdit,
  billAmountSave,
  shownAmount,
} from "@/lib/reconciliation/bill-amount-edit";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";

type Sent = NonNullable<BillAmountEdit["sent"]>;

const payment = makeBillPayment();
const sent = (state: Sent["state"]): Sent => ({ amount: 100, edit: 3, state });
const typed = (amount: number | undefined) => ({ amount });

describe("amountToSave", () => {
  it.each([
    ["nothing typed", undefined, undefined],
    ["a blank input", typed(undefined), undefined],
    ["$0", typed(0), undefined],
    ["an amount", typed(0.01), 0.01],
  ])("for %s", (_name, typedAmount, expected) => {
    expect(amountToSave({ payment, typed: typedAmount })).toBe(expected);
  });
});

describe("shownAmount", () => {
  it("shows the amount sent until something is typed", () => {
    expect(shownAmount({ payment, sent: sent("saving") })).toBe(100);
  });

  it("shows a cleared input as blank over the amount sent", () => {
    expect(
      shownAmount({ payment, sent: sent("saving"), typed: typed(undefined) }),
    ).toBeUndefined();
  });
});

describe("billAmountSave", () => {
  it.each([
    ["a newer amount while one saves", "saving", 140, "saving"],
    ["a newer amount after a save", "saved", 140, "pending"],
    ["a newer amount after a failure", "failed", 140, "pending"],
    ["a cleared input while one saves", "saving", undefined, "saving"],
    ["a cleared input after a failure", "failed", undefined, "failed"],
  ] as const)("for %s", (_name, state, amount, expected) => {
    expect(
      billAmountSave({ payment, sent: sent(state), typed: typed(amount) })
        ?.state,
    ).toBe(expected);
  });

  it("is saved for as long as its mark shows", () => {
    expect(billAmountSave(undefined, 3)).toEqual({ edit: 3, state: "saved" });
    expect(billAmountSave({ payment, sent: sent("saved") })).toBeUndefined();
  });
});
