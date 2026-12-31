import { describe, expect, it } from "vitest";

import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import {
  countedBills,
  type CountedBillsInputs,
  heldPayments,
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
    earlyBills: undefined,
    nearbyBillPayments: [],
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
    ).toEqual([
      { ...rent, accountId: "early", isPaid: false, isPaidByEntryDay: false },
    ]);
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

describe("countedBills — marked paid (#1352)", () => {
  const rent = payment("rent", "2027-01-01", 1800);
  const water = payment("water", "2027-01-10", 30);

  it("holds only the payments not marked paid", () => {
    expect(
      heldPayments(
        counted({
          billPayments: [rent, water],
          paidBillPayments: { rent: true },
        }),
      ).map(({ id }) => id),
    ).toEqual(["water"]);
  });

  it("still lists a paid payment, in its place", () => {
    expect(
      counted({
        billPayments: [rent, water],
        paidBillPayments: { rent: true },
      }).payments.map(({ id, isPaid }) => [id, isPaid]),
    ).toEqual([
      ["rent", true],
      ["water", false],
    ]);
  });

  it("does nothing for a mark that names no payment of the month", () => {
    const billPayments = [rent, water];
    expect(counted({ billPayments, paidBillPayments: { gone: true } })).toEqual(
      counted({ billPayments }),
    );
  });

  it("keeps the inferred Primary when its Bill is marked paid", () => {
    // Late pays $1,800 of Bills, so it is Primary over Early's $500 float.
    const lateRent = payment("rent", "2027-01-01", 1800, "late");
    expect(
      counted({
        accounts: [account("early", ShortTerm, 500), account("late")],
        billPayments: [lateRent, water],
        chosenPrimaryAccountId: undefined,
        paidBillPayments: { rent: true },
      }).primaryAccountId,
    ).toBe("late");
  });
});

describe("countedBills — the entry day (#1352)", () => {
  const water = payment("water", "2027-01-10", 30);
  const paidOn = (overrides: Partial<CountedBillsInputs>) =>
    counted({ billPayments: [water], ...overrides }).payments[0]?.isPaid;

  it.each([
    ["the day before its date", "2027-01-09", false],
    ["on its date", "2027-01-10", false],
    ["the day after its date", "2027-01-11", true],
    ["before the month started", "2026-12-29", false],
  ])("counts a balance entered %s", (_name, early, isPaid) => {
    expect(paidOn({ cashEnteredOn: { early } })).toBe(isPaid);
  });

  it("holds a payment whose account's entry day isn't known", () => {
    expect(paidOn({ cashEnteredOn: { late: "2027-01-31" } })).toBe(false);
  });

  it("holds a payment of an account with no balance entered", () => {
    expect(
      paidOn({
        accountBalances: { late: 100 },
        cashEnteredOn: { early: "2027-01-31" },
      }),
    ).toBe(false);
  });

  it("stays held while the account that now pays it has no later balance", () => {
    expect(
      paidOn({
        cashEnteredOn: { early: "2027-01-15", late: "2027-01-22" },
        paidBillPayments: {
          water: { accountId: "late", enteredOn: "2027-01-20" },
        },
      }),
    ).toBe(false);
  });

  it("stays held once the account it was made against is deleted", () => {
    expect(
      paidOn({
        cashEnteredOn: { deleted: "2027-01-14", early: "2027-01-15" },
        paidBillPayments: {
          water: { accountId: "deleted", enteredOn: "2027-01-14" },
        },
      }),
    ).toBe(false);
  });

  it("lapses once both accounts have later balances", () => {
    expect(
      paidOn({
        cashEnteredOn: { early: "2027-01-15", late: "2027-01-15" },
        paidBillPayments: {
          water: { accountId: "late", enteredOn: "2027-01-14" },
        },
      }),
    ).toBe(true);
  });

  it.each([
    [
      "holds it for the balance it was made against",
      "early",
      "2027-01-15",
      false,
    ],
    ["holds it for an earlier entry day", "early", "2027-01-20", false],
    [
      "lapses once the balance is entered on a later day",
      "early",
      "2027-01-14",
      true,
    ],
    ["holds it when another account now pays it", "late", "2027-01-14", false],
  ])("marked not paid: %s", (_name, accountId, enteredOn, isPaid) => {
    expect(
      paidOn({
        cashEnteredOn: { early: "2027-01-15" },
        paidBillPayments: { water: { accountId, enteredOn } },
      }),
    ).toBe(isPaid);
  });

  it("lets a mark pay what the entry day holds", () => {
    expect(
      paidOn({
        cashEnteredOn: { early: "2027-01-01" },
        paidBillPayments: { water: true },
      }),
    ).toBe(true);
  });

  it("goes by the entry day of the account the inferred Primary is", () => {
    // Late's float makes it Primary, though Early has the larger balance.
    expect(
      counted({
        accounts: [account("early"), account("late", ShortTerm, 900)],
        billPayments: [water],
        cashEnteredOn: { early: "2027-01-31", late: "2027-01-05" },
        chosenPrimaryAccountId: undefined,
      }).payments,
    ).toMatchObject([{ accountId: "late", isPaid: false }]);
  });
});

describe("countedBills — just outside the month (#1360)", () => {
  const nearby = (id: string, date: string, due: "after" | "before") => ({
    ...payment(id, date, 100),
    due,
  });
  const nearbyWith = (overrides: Parameters<typeof counted>[0]) =>
    counted({
      nearbyBillPayments: [
        nearby("next", "2027-02-01", "after"),
        nearby("28th", "2026-12-28", "before"),
        nearby("29th", "2026-12-29", "before"),
      ],
      ...overrides,
    }).nearby.map(({ id, isPaid }) => [id, isPaid]);

  it("lists those before it that the Ledger figures say it holds", () => {
    expect(nearbyWith({ earlyBills: { "29th": 0 } })).toEqual([
      ["29th", false],
      ["next", false],
    ]);
  });

  it("counts one as paid by the payer's own entry day", () => {
    expect(
      nearbyWith({
        cashEnteredOn: { early: "2026-12-29", late: "2026-12-28" },
        earlyBills: { "28th": 100, "29th": 100 },
      }),
    ).toEqual([
      ["28th", true],
      ["29th", false],
      ["next", false],
    ]);
  });

  it("lists none before it when the figures name none", () => {
    expect(nearbyWith({})).toEqual([["next", false]]);
  });
});

describe("countedBills — where a mark leaves the cash (#1384)", () => {
  const rent = payment("rent", "2027-01-01", 1800);
  const cashEnteredOn = { early: "2027-01-05", late: "2027-01-03" };
  const placed = (overrides: Partial<CountedBillsInputs>) =>
    counted({ billPayments: [rent], cashEnteredOn, ...overrides }).payments;

  it("holds one paid from another account's older balance on that account", () => {
    expect(
      placed({
        paidBillPayments: { rent: { accountId: "late", paidOn: "2027-01-10" } },
      }),
    ).toMatchObject([
      { accountId: "early", heldOnAccountId: "late", stillInAccountId: "late" },
    ]);
  });

  it("holds it on its payer once that account has left Everyday", () => {
    const [held] = placed({
      accounts: [account("early"), account("late", LongTerm)],
      paidBillPayments: { rent: { accountId: "late", paidOn: "2027-01-10" } },
    });
    expect([held?.outdatedAccountId, held?.heldOnAccountId]).toEqual([
      "late",
      undefined,
    ]);
  });

  it("leaves one marked not paid with no account once that one is deleted", () => {
    const [held] = placed({
      accounts: [account("early")],
      paidBillPayments: {
        rent: { accountId: "late", enteredOn: "2027-01-03" },
      },
    });
    expect([held?.isPaid, held?.stillInAccountId]).toEqual([false, undefined]);
  });
});
