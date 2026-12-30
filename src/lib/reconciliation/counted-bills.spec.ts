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

describe("countedBills — what is held", () => {
  it("holds every payment of the month once, by date", () => {
    expect(
      counted({
        billPayments: [
          payment("tax", "2027-01-31", 600),
          payment("rent", "2027-01-01", 1800),
          payment("rent-late", "2027-01-15", 900, "late"),
        ],
      }).payments.map(({ accountId, id }) => [id, accountId]),
    ).toEqual([
      ["rent", "early"],
      ["rent-late", "late"],
      ["tax", "early"],
    ]);
  });

  it("holds the same for an account whose balance isn't entered", () => {
    const rent = payment("rent", "2027-01-01", 1800);
    expect(
      counted({ accountBalances: {}, billPayments: [rent] }).payments,
    ).toEqual([{ ...rent, accountId: "early" }]);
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
        billPayments: [payment("water", "2027-01-10", 30)],
      }),
    ).toBe("late");
  });

  it("counts the Bills each account pays towards its target", () => {
    // Late has the smaller balance but pays $160, over Early's $100.
    expect(
      primaryOf({
        billPayments: [
          payment("early", "2027-01-10", 100, "early"),
          payment("late", "2027-01-10", 160, "late"),
        ],
      }),
    ).toBe("late");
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
