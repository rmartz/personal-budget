import { describe, expect, it } from "vitest";

import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { calculateReconciliation } from "@/lib/reconciliation/reconciliation-result";
import {
  makeInputs,
  resultOf,
} from "@/lib/reconciliation/reconciliation-result-tests/fixtures";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";

const { LongTerm, ShortTerm } = ReconciliationAccountTier;

const everyday = (id: string, targetFloat = 0): ReconciliationAccount => ({
  id,
  name: id,
  targetFloat,
  tier: ShortTerm,
});

const rent = makeBillPayment({ amount: 1800, id: "rent" });

/** $5,000 in a Ledger, whose figures already count the $1,800 Bill as paid. */
function monthOf(overrides: Partial<ReconciliationInputs> = {}) {
  return resultOf({
    accountBalances: { checking: 5000 },
    accounts: [everyday("checking")],
    billPayments: [rent],
    holdingBalances: {},
    holdings: [],
    ledgers: [
      {
        cashBalance: 3200,
        investmentBalance: 0,
        ledgerId: "home",
        monthlyInvestmentTarget: 0,
      },
    ],
    ...overrides,
  });
}

const spare = ({ cashGap, unallocatedCash }: ReturnType<typeof monthOf>) => ({
  cashGap,
  unallocatedCash,
});

describe("calculateReconciliation — Bills marked paid (#1352)", () => {
  it("leaves $0 of $5,000 unallocated while the Bill is unmarked", () => {
    expect(spare(monthOf())).toEqual({ cashGap: 0, unallocatedCash: 0 });
  });

  it("leaves $0 of $3,200 unallocated once it is marked paid", () => {
    expect(
      spare(
        monthOf({
          accountBalances: { checking: 3200 },
          paidBillPayments: { rent: true },
        }),
      ),
    ).toEqual({ cashGap: 0, unallocatedCash: 0 });
  });

  it("leaves $0 of $3,200 unallocated when it is entered after the Bill", () => {
    expect(
      spare(
        monthOf({
          accountBalances: { checking: 3200 },
          billPayments: [{ ...rent, date: "2026-12-05" }],
          cashEnteredOn: { checking: "2026-12-10" },
        }),
      ),
    ).toEqual({ cashGap: 0, unallocatedCash: 0 });
  });

  it.each([
    ["holds it for a balance from before", 5000, "2026-12-01"],
    [
      "frees nothing once the balance is entered without it",
      3200,
      "2026-12-10",
    ],
  ])("marked paid on the 10th: %s (#1384)", (_name, checking, enteredOn) => {
    expect(
      spare(
        monthOf({
          accountBalances: { checking },
          cashEnteredOn: { checking: enteredOn },
          paidBillPayments: {
            rent: { accountId: "checking", paidOn: "2026-12-10" },
          },
        }),
      ),
    ).toEqual({ cashGap: 0, unallocatedCash: 0 });
  });

  it("frees the cash when the older balance is confirmed that day (#1384)", () => {
    expect(
      spare(
        monthOf({
          cashEnteredOn: { checking: "2026-12-10" },
          paidBillPayments: {
            rent: { accountId: "checking", paidOn: "2026-12-10" },
          },
        }),
      ),
    ).toEqual({ cashGap: 0, unallocatedCash: 1800 });
  });

  describe("once Thrift pays the Bill instead (#1384)", () => {
    /** Rent was marked paid against Checking; the Ledger has the rest. */
    function thriftPays({
      checking,
      thrift,
      ...overrides
    }: Partial<ReconciliationInputs> & {
      checking: [balance: number, enteredOn: string];
      thrift: [balance: number, enteredOn: string];
    }) {
      return monthOf({
        accountBalances: {
          checking: checking[0],
          savings: 0,
          thrift: thrift[0],
        },
        accounts: [
          everyday("checking"),
          everyday("thrift"),
          { ...everyday("savings"), tier: LongTerm },
        ],
        cashEnteredOn: { checking: checking[1], thrift: thrift[1] },
        ledgers: [
          {
            cashBalance: 9200,
            investmentBalance: 0,
            ledgerId: "home",
            monthlyInvestmentTarget: 0,
          },
        ],
        paidBillPayments: {
          rent: { accountId: "checking", paidOn: "2026-12-10" },
        },
        ...overrides,
      });
    }
    /** What the transfers add to an account, less what they take. */
    const netInto = (
      { accountTransfers = [] }: ReturnType<typeof monthOf>,
      id: string,
    ) =>
      accountTransfers.reduce(
        (sum, { amount, fromAccountId, toAccountId }) =>
          sum +
          (toAccountId === id ? amount : 0) -
          (fromAccountId === id ? amount : 0),
        0,
      );

    it("holds it on Checking while that balance is older, so no transfer takes it", () => {
      const result = thriftPays({
        checking: [5000, "2026-12-01"],
        thrift: [6000, "2026-12-10"],
      });
      expect(result.primaryAccountId).toBe("thrift");
      expect(spare(result)).toEqual({ cashGap: 0, unallocatedCash: 0 });
      expect(netInto(result, "checking")).toBe(-3200);
    });

    it("frees it with Checking's new balance when Primary was inferred", () => {
      const result = thriftPays({
        checking: [3200, "2026-12-12"],
        thrift: [6000, "2026-12-01"],
      });
      expect(result.primaryAccountId).toBe("thrift");
      expect(spare(result)).toEqual({ cashGap: 0, unallocatedCash: 0 });
    });

    it("isn't held again when the user picks another Primary", () => {
      const result = thriftPays({
        checking: [3200, "2026-12-10"],
        chosenPrimaryAccountId: "thrift",
        thrift: [6000, "2026-12-01"],
      });
      expect(spare(result)).toEqual({ cashGap: 0, unallocatedCash: 0 });
    });

    it("stays held for Thrift's older balance when the Bill names it", () => {
      const result = thriftPays({
        billPayments: [{ ...rent, payingAccountId: "thrift" }],
        checking: [5000, "2026-12-10"],
        thrift: [6000, "2026-12-01"],
      });
      expect(spare(result)).toEqual({ cashGap: 0, unallocatedCash: 0 });
      expect(netInto(result, "thrift")).toBe(-4200);
    });

    it("stays held once Checking has left Everyday", () => {
      const result = thriftPays({
        accounts: [
          { ...everyday("checking"), tier: LongTerm },
          everyday("thrift"),
        ],
        checking: [5000, "2026-12-01"],
        thrift: [6000, "2026-12-10"],
      });
      expect(spare(result)).toEqual({ cashGap: 0, unallocatedCash: 0 });
    });
  });

  it("counts an estimate still held as estimated (#1384)", () => {
    expect(
      calculateReconciliation(
        makeInputs({
          accounts: [everyday("checking")],
          billPayments: [{ ...rent, estimated: true }],
          paidBillPayments: {
            rent: { accountId: "checking", paidOn: "2026-12-10" },
          },
        }),
      ).estimatedExpenseIds,
    ).toEqual(["rent"]);
  });

  it("is short by a paid Bill whose entry day isn't known", () => {
    expect(monthOf({ accountBalances: { checking: 3200 } }).cashGap).toBe(1800);
  });

  it("gives today's figures with nothing marked", () => {
    expect(monthOf({ paidBillPayments: {} })).toEqual(monthOf());
  });

  it("gives the earlier figures back once unmarked", () => {
    expect(monthOf({ paidBillPayments: { rent: undefined } })).toEqual(
      monthOf(),
    );
  });

  it("keeps the Ledgers' cash as it was", () => {
    expect(monthOf({ paidBillPayments: { rent: true } }).ledgerCash).toBe(3200);
  });

  it("lists no estimate for a payment marked paid", () => {
    expect(
      calculateReconciliation(
        makeInputs({
          billPayments: [{ ...rent, estimated: true }],
          paidBillPayments: { rent: true },
        }),
      ).estimatedExpenseIds,
    ).toEqual([]);
  });
});

describe("calculateReconciliation — paid Bills by account (#1352)", () => {
  const accounts = [everyday("checking", 500), everyday("thrift")];
  const fromThrift = { ...rent, payingAccountId: "thrift" };

  it("holds nothing on the account a paid Bill names", () => {
    const { accountTargets } = monthOf({
      accountBalances: { checking: 3200, thrift: 0 },
      accounts,
      billPayments: [fromThrift],
      chosenPrimaryAccountId: "checking",
      paidBillPayments: { rent: true },
    });
    expect(
      accountTargets?.map(({ accountId, pays }) => [accountId, pays]),
    ).toEqual([
      ["checking", 0],
      ["thrift", 0],
    ]);
  });

  it("moves no money for it", () => {
    expect(
      monthOf({
        accountBalances: { checking: 3700, thrift: 0 },
        accounts,
        billPayments: [fromThrift],
        chosenPrimaryAccountId: "checking",
        paidBillPayments: { rent: true },
      }).accountTransfers,
    ).toEqual([]);
  });

  it("keeps the inferred Primary where it was before the mark", () => {
    const { primaryAccountId, primaryInferred } = monthOf({
      accountBalances: { checking: 3700, thrift: 0 },
      accounts,
      billPayments: [fromThrift],
      paidBillPayments: { rent: true },
    });
    expect({ primaryAccountId, primaryInferred }).toEqual({
      primaryAccountId: "thrift",
      primaryInferred: true,
    });
  });
});
