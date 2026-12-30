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
    chosenPrimaryAccountId: "early",
    month: "2027-01",
    ...overrides,
  });
}

function payment(
  id: string,
  date: string,
  amount: number,
  payingAccountId?: string,
) {
  return makeBillPayment({
    amount,
    billId: id,
    date,
    id,
    name: id,
    ...(payingAccountId !== undefined ? { payingAccountId } : {}),
  });
}

const heldIds = (overrides: Partial<CountedBillsInputs>) =>
  counted(overrides).payments.map(({ id }) => id);

describe("countedBills — the larger month", () => {
  it("holds the reconciled month's payments when they are the larger", () => {
    const { holds, payments } = counted({
      billPayments: [
        payment("rent-jan", "2027-01-01", 1800),
        payment("tax-jan", "2027-01-31", 600),
        payment("rent-feb", "2027-02-01", 1800),
      ],
    });
    expect(holds).toEqual([
      { accountId: "early", amount: 2400, month: "2027-01" },
    ]);
    expect(payments.map(({ id }) => id)).toEqual(["rent-jan", "tax-jan"]);
  });

  it("holds the next month's payments when they are the larger", () => {
    const { holds, payments } = counted({
      billPayments: [
        payment("rent-jan", "2027-01-01", 1800),
        payment("rent-feb", "2027-02-01", 1800),
        payment("tax-feb", "2027-02-28", 600),
      ],
    });
    expect(holds).toEqual([
      { accountId: "early", amount: 2400, month: "2027-02" },
    ]);
    expect(payments.map(({ id }) => id)).toEqual(["rent-feb", "tax-feb"]);
  });

  it("holds the reconciled month's on a tie, to the cent", () => {
    expect(
      heldIds({
        billPayments: [
          // 0.1 + 0.2 is more than 0.3 in floating point.
          payment("jan", "2027-01-05", 0.3),
          payment("feb-1", "2027-02-05", 0.1),
          payment("feb-2", "2027-02-06", 0.2),
        ],
      }),
    ).toEqual(["jan"]);
  });

  it("holds a yearly Bill in the reconciled month only", () => {
    expect(
      heldIds({ billPayments: [payment("yearly", "2027-01-20", 900)] }),
    ).toEqual(["yearly"]);
  });

  it("holds a yearly Bill in the next month only", () => {
    expect(
      counted({ billPayments: [payment("yearly", "2027-02-20", 900)] }).holds,
    ).toEqual([{ accountId: "early", amount: 900, month: "2027-02" }]);
  });

  it("holds all five payments of a weekly Bill's longer month", () => {
    const weekly = [
      ...["01", "08", "15", "22", "29"].map((day) => `2027-01-${day}`),
      ...["05", "12", "19", "26"].map((day) => `2027-02-${day}`),
    ].map((date) => payment(date, date, 40));
    expect(counted({ billPayments: weekly }).holds).toEqual([
      { accountId: "early", amount: 200, month: "2027-01" },
    ]);
  });

  it("holds a different month for each of two accounts", () => {
    const { holds, payments } = counted({
      billPayments: [
        payment("early-jan", "2027-01-10", 100, "early"),
        payment("early-feb", "2027-02-10", 50, "early"),
        payment("late-jan", "2027-01-10", 100, "late"),
        payment("late-feb", "2027-02-10", 150, "late"),
      ],
    });
    expect(holds).toEqual([
      { accountId: "early", amount: 100, month: "2027-01" },
      { accountId: "late", amount: 150, month: "2027-02" },
    ]);
    expect(payments.map(({ id }) => id)).toEqual(["early-jan", "late-feb"]);
  });

  it("lists every payment of both months, and none of another", () => {
    const { placed } = counted({
      billPayments: [
        payment("mar", "2027-03-01", 5000),
        payment("feb", "2027-02-28", 20),
        payment("jan", "2027-01-01", 10),
        payment("dec", "2026-12-31", 5000),
      ],
    });
    expect(placed.map(({ id }) => id)).toEqual(["jan", "feb"]);
  });
});

describe("countedBills — the account that pays", () => {
  const accountOf = (overrides: Partial<CountedBillsInputs>) =>
    counted(overrides).payments.map(({ accountId }) => accountId);

  it("holds a Bill naming no account on the Primary", () => {
    expect(
      accountOf({
        billPayments: [payment("water", "2027-01-10", 30)],
        chosenPrimaryAccountId: "late",
      }),
    ).toEqual(["late"]);
  });

  it("holds a Bill whose account left Everyday on the Primary", () => {
    expect(
      accountOf({
        accounts: [account("early"), account("late", LongTerm)],
        billPayments: [payment("water", "2027-01-20", 30, "late")],
      }),
    ).toEqual(["early"]);
  });
});

describe("countedBills — with no Primary chosen", () => {
  const primaryOf = (overrides: Partial<CountedBillsInputs>) =>
    counted({ chosenPrimaryAccountId: undefined, ...overrides })
      .primaryAccountId;

  it("picks the account with the highest target", () => {
    // Late has the smaller balance but the $2,000 float.
    expect(
      primaryOf({
        accounts: [account("early"), account("late", ShortTerm, 2000)],
        billPayments: [payment("water", "2027-02-10", 30)],
      }),
    ).toBe("late");
  });

  it("goes by what each account holds, not by both its months", () => {
    // Late pays $160 over the two months but holds only $80 at once.
    expect(
      primaryOf({
        billPayments: [
          payment("early-jan", "2027-01-10", 100, "early"),
          payment("late-jan", "2027-01-10", 80, "late"),
          payment("late-feb", "2027-02-10", 80, "late"),
        ],
      }),
    ).toBe("early");
  });

  it("starts from the largest balance when the targets tie", () => {
    expect(
      primaryOf({ billPayments: [payment("water", "2027-01-20", 30)] }),
    ).toBe("early");
  });

  it("holds on another account when there is no Everyday one", () => {
    expect(
      primaryOf({
        accounts: [account("early", LongTerm), account("late", LongTerm)],
        billPayments: [payment("water", "2027-01-20", 30)],
      }),
    ).toBe("early");
  });
});
