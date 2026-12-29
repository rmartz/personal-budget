import { describe, expect, it } from "vitest";

import {
  billInputAfterPaymentEdit,
  billInputFrom,
} from "@/lib/bills/bill-input";
import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";

const phone = makeGoal({
  id: "phone",
  name: "Phone",
  priority: 1,
  refills: true,
  cadence: { anchorOn: "2027-01-08", every: 1, unit: "month" },
  periodAmount: 60,
  bill: { nextDueOn: "2027-02-08", payingAccountId: "checking" },
});
const payment = { amount: 60, billDueOn: "2027-01-08", goalId: "phone" };

describe("billInputFrom", () => {
  it("reads back what the Bill dialog saved", () => {
    expect(billInputFrom(phone)).toEqual({
      cadence: phone.cadence,
      isFixed: false,
      name: "Phone",
      payingAccountId: "checking",
      periodAmount: 60,
    });
  });

  it("is undefined for a Budget", () => {
    expect(billInputFrom({ ...phone, bill: undefined })).toBeUndefined();
  });
});

describe("billInputAfterPaymentEdit", () => {
  it("takes a varying Bill's edited actual as its amount", () => {
    expect(billInputAfterPaymentEdit(phone, payment, 72)?.periodAmount).toBe(
      72,
    );
  });

  it("leaves a fixed Bill as it is", () => {
    const fixed = {
      ...phone,
      bill: { ...phone.bill!, isFixed: true as const },
    };
    expect(billInputAfterPaymentEdit(fixed, payment, 72)).toBeUndefined();
  });

  it("leaves it when the amount is unchanged", () => {
    expect(billInputAfterPaymentEdit(phone, payment, 60)).toBeUndefined();
  });

  it("leaves it for a transaction that isn't its payment", () => {
    expect(
      billInputAfterPaymentEdit(
        phone,
        { amount: 60, billDueOn: undefined, goalId: "phone" },
        72,
      ),
    ).toBeUndefined();
  });
});
