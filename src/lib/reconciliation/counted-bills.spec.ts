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
    const { payments, placed: all } = counted({
      billPayments: [payment("rent", "2027-01-20", "late")],
      cashEnteredOn: { early: "2027-01-01" },
    });
    expect(payments).toEqual([]);
    expect(all).toMatchObject([{ id: "rent", uncounted: "notCovered" }]);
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

  it("says why it leaves out a payment before or after the window", () => {
    // Late covers Jan 15 – Feb 14.
    expect(
      counted({
        billPayments: [
          payment("before", "2027-01-14", "late"),
          payment("first", "2027-01-15", "late"),
          payment("last", "2027-02-14", "late"),
          payment("after", "2027-02-15", "late"),
        ],
      }).placed.map(({ id, uncounted }) => [id, uncounted]),
    ).toEqual([
      ["before", "inBalance"],
      ["first", undefined],
      ["last", undefined],
      ["after", "notCovered"],
    ]);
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
