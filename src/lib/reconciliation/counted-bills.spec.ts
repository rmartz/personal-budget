import { describe, expect, it } from "vitest";

import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import {
  countedBills,
  type CountedBillsInputs,
} from "@/lib/reconciliation/counted-bills";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";

const { LongTerm, ShortTerm } = ReconciliationAccountTier;

function account(
  id: string,
  tier: ReconciliationAccountTier = ShortTerm,
  targetFloat = 0,
): ReconciliationAccount {
  return { id, name: id, targetFloat, tier };
}

function counted(overrides: Partial<CountedBillsInputs> = {}) {
  return countedBills({
    accountBalances: { early: 500, late: 100 },
    accounts: [account("early"), account("late")],
    billPayments: [],
    cardBalances: {},
    cards: [],
    cashEnteredOn: { early: "2027-01-01", late: "2027-01-15" },
    chosenPrimaryAccountId: "early",
    ...overrides,
  });
}

function payment(id: string, date: string, payingAccountId?: string) {
  return makeBillPayment({
    billId: id,
    date,
    id,
    name: id,
    ...(payingAccountId !== undefined ? { payingAccountId } : {}),
  });
}

/** `account: payment ids` for what was counted. */
function placed(overrides: Partial<CountedBillsInputs>) {
  return counted(overrides).payments.map((p) => `${p.accountId}: ${p.id}`);
}

describe("countedBills — each account's own window", () => {
  it("counts a payment by its paying account's window, not another's", () => {
    // Early covers Jan 1 – 31, Late Jan 15 – Feb 14.
    expect(
      placed({
        billPayments: [
          payment("early-jan-10", "2027-01-10", "early"),
          payment("early-feb-10", "2027-02-10", "early"),
          payment("late-jan-10", "2027-01-10", "late"),
          payment("late-feb-10", "2027-02-10", "late"),
        ],
      }),
    ).toEqual(["early: early-jan-10", "late: late-feb-10"]);
  });

  it("counts a payment of a Bill naming no account on the Primary", () => {
    expect(
      placed({
        billPayments: [payment("water", "2027-02-10")],
        chosenPrimaryAccountId: "late",
      }),
    ).toEqual(["late: water"]);
  });

  it("puts a Bill whose account left Everyday on the Primary", () => {
    expect(
      placed({
        accounts: [account("early"), account("late", LongTerm)],
        billPayments: [payment("water", "2027-01-20", "late")],
      }),
    ).toEqual(["early: water"]);
  });

  it("counts nothing on an account with no balance entered", () => {
    expect(
      counted({
        billPayments: [payment("rent", "2027-01-20", "late")],
        cashEnteredOn: { early: "2027-01-01" },
      }),
    ).toEqual({ payments: [], windows: [] });
  });

  it("counts both payments of a Bill due twice in the window", () => {
    expect(
      placed({
        billPayments: [
          payment("phone-1", "2027-01-05"),
          payment("phone-2", "2027-01-19"),
          payment("phone-3", "2027-02-02"),
        ],
      }),
    ).toEqual(["early: phone-1", "early: phone-2"]);
  });

  it("counts a payment due the 31st in a short month once", () => {
    // Entered January 31: through February 28, where the payment falls.
    expect(
      placed({
        billPayments: [
          payment("jan", "2027-01-31"),
          payment("feb", "2027-02-28"),
          payment("mar", "2027-03-31"),
        ],
        cashEnteredOn: { early: "2027-01-31" },
      }),
    ).toEqual(["early: jan", "early: feb"]);
  });

  it("orders the payments by date", () => {
    expect(
      placed({
        billPayments: [
          payment("b", "2027-01-20"),
          payment("a", "2027-01-20"),
          payment("c", "2027-01-05"),
        ],
      }),
    ).toEqual(["early: c", "early: a", "early: b"]);
  });

  it("gives the window of an account whose payments all fall outside it", () => {
    expect(
      counted({ billPayments: [payment("rent", "2027-02-20", "late")] })
        .windows,
    ).toEqual([{ accountId: "late", from: "2027-01-15", to: "2027-02-14" }]);
  });
});

describe("countedBills — with no Primary chosen", () => {
  const inferred = { chosenPrimaryAccountId: undefined };

  it("uses the window of the account with the highest target", () => {
    // Late has the smaller balance but the $2,000 float, so it is Primary.
    expect(
      placed({
        ...inferred,
        accounts: [account("early"), account("late", ShortTerm, 2000)],
        billPayments: [payment("water", "2027-02-10")],
      }),
    ).toEqual(["late: water"]);
  });

  it("starts from the largest balance when the targets tie", () => {
    expect(
      placed({ ...inferred, billPayments: [payment("water", "2027-01-20")] }),
    ).toEqual(["early: water"]);
  });

  it("keeps a payment on its account while its amount is typed", () => {
    // $600 makes Early's target the highest; $6 alone would make it Late's.
    const typing = (amounts: { amount: number; amountBeforeEdits?: number }) =>
      placed({
        accounts: [account("early"), account("late", ShortTerm, 500)],
        billPayments: [{ ...payment("electric", "2027-01-20"), ...amounts }],
        chosenPrimaryAccountId: undefined,
      });
    expect(typing({ amount: 600 })).toEqual(["early: electric"]);
    expect(typing({ amount: 6 })).toEqual(["late: electric"]);
    expect(typing({ amount: 6, amountBeforeEdits: 600 })).toEqual([
      "early: electric",
    ]);
  });

  it("counts on another account when there is no Everyday one", () => {
    expect(
      placed({
        ...inferred,
        accounts: [account("early", LongTerm), account("late", LongTerm)],
        billPayments: [payment("water", "2027-01-20")],
      }),
    ).toEqual(["early: water"]);
  });
});
