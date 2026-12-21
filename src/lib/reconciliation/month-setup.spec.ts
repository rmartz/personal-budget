import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { ReconciliationExpenseType } from "@/lib/firebase/schema/reconciliation-expenses";
import {
  type MonthSetup,
  setupForMonth,
} from "@/lib/reconciliation/month-setup";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/stored-entries";

const NO_ENTRIES: ReconciliationEntryValues = {
  accountBalances: {},
  alreadyInvestedThisMonth: 0,
  cardBalances: {},
  expenseAmounts: {},
  holdingBalances: {},
};

function makeSetup(createdMonth: string | undefined): MonthSetup {
  const created = createdMonth === undefined ? {} : { createdMonth };
  return {
    accounts: [
      {
        id: "acct-1",
        name: "Pursue Checking",
        tier: ReconciliationAccountTier.ShortTerm,
        ...created,
      },
    ],
    cards: [{ id: "card-1", name: "Rewards Card", ...created }],
    expenses: [
      {
        id: "exp-1",
        name: "Electric Bill",
        type: ReconciliationExpenseType.StatementBalance,
        typicalAmount: 80,
        ...created,
      },
    ],
    holdings: [
      {
        id: "hold-1",
        name: "Rearguard Brokerage",
        targetPercent: 100,
        ...created,
      },
    ],
  };
}

describe("setupForMonth", () => {
  function withEarlier(createdMonth: string | undefined): MonthSetup {
    const later = makeSetup("2026-12");
    const earlier = makeSetup(createdMonth);
    return {
      accounts: [
        ...later.accounts,
        ...earlier.accounts.map((a) => ({ ...a, id: "acct-0" })),
      ],
      cards: later.cards,
      expenses: later.expenses,
      holdings: [
        ...later.holdings,
        ...earlier.holdings.map((h) => ({ ...h, id: "hold-0" })),
      ],
    };
  }

  it("leaves out what was added in a later month with nothing entered", () => {
    expect(
      setupForMonth("2026-11", withEarlier(undefined), NO_ENTRIES),
    ).toEqual({
      accounts: [withEarlier(undefined).accounts[1]],
      cards: [],
      expenses: [],
      holdings: [withEarlier(undefined).holdings[1]],
    });
  });

  it("keeps later cash accounts when the month has none of its own", () => {
    const { accounts } = setupForMonth(
      "2026-11",
      makeSetup("2026-12"),
      NO_ENTRIES,
    );
    expect(accounts.map((a) => a.id)).toEqual(["acct-1"]);
  });

  it("keeps later holdings when the month has none of its own", () => {
    const { holdings } = setupForMonth(
      "2026-11",
      makeSetup("2026-12"),
      NO_ENTRIES,
    );
    expect(holdings.map((h) => h.id)).toEqual(["hold-1"]);
  });

  it("keeps what was added in the month itself", () => {
    const setup = makeSetup("2026-11");
    expect(setupForMonth("2026-11", setup, NO_ENTRIES)).toEqual(setup);
  });

  it("keeps what was added in an earlier month", () => {
    const setup = makeSetup("2026-10");
    expect(setupForMonth("2026-11", setup, NO_ENTRIES)).toEqual(setup);
  });

  it("keeps what was saved before records said when they were added", () => {
    const setup = makeSetup(undefined);
    expect(setupForMonth("2026-11", setup, NO_ENTRIES)).toEqual(setup);
  });

  it("keeps a later account with a balance entered for the month", () => {
    const { accounts } = setupForMonth("2026-11", makeSetup("2026-12"), {
      ...NO_ENTRIES,
      accountBalances: { "acct-1": 1200 },
    });
    expect(accounts.map((a) => a.id)).toEqual(["acct-1"]);
  });

  it("keeps a later card with a balance entered for the month", () => {
    const { cards } = setupForMonth("2026-11", makeSetup("2026-12"), {
      ...NO_ENTRIES,
      cardBalances: { "card-1": { statementBalance: 40 } },
    });
    expect(cards.map((c) => c.id)).toEqual(["card-1"]);
  });

  it("keeps a later expense with an amount entered for the month", () => {
    const { expenses } = setupForMonth("2026-11", makeSetup("2026-12"), {
      ...NO_ENTRIES,
      expenseAmounts: { "exp-1": 75 },
    });
    expect(expenses.map((e) => e.id)).toEqual(["exp-1"]);
  });

  it("keeps a later holding with a balance entered for the month", () => {
    const { holdings } = setupForMonth("2026-11", makeSetup("2026-12"), {
      ...NO_ENTRIES,
      holdingBalances: { "hold-1": 5000 },
    });
    expect(holdings.map((h) => h.id)).toEqual(["hold-1"]);
  });
});
