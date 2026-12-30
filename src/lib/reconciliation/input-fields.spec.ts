import { describe, expect, it } from "vitest";

import { makeReconciliation } from "@/lib/reconciliation/fixtures";
import {
  amountKey,
  cardBalanceKey,
  editedIds,
  paidBillKey,
  shownInputs,
  toPatch,
} from "@/lib/reconciliation/input-fields";

describe("toPatch", () => {
  it("puts an amount under its group", () => {
    expect(toPatch({ [amountKey("holdingBalances", "h1")]: 4000 })).toEqual({
      holdingBalances: { h1: 4000 },
    });
  });

  it("clears a blank input", () => {
    expect(
      toPatch({ [amountKey("accountBalances", "a1")]: undefined }),
    ).toEqual({ accountBalances: { a1: null } });
  });

  it("puts both of a card's balances under the card", () => {
    expect(
      toPatch({
        [cardBalanceKey("c1", "statementBalance")]: 310,
        [cardBalanceKey("c1", "totalBalance")]: undefined,
      }),
    ).toEqual({
      cardBalances: { c1: { statementBalance: 310, totalBalance: null } },
    });
  });
});

describe("toPatch — Bills marked paid (#1352)", () => {
  it("marks a checked payment", () => {
    expect(toPatch({ [paidBillKey("rent_2026-12-01")]: true })).toEqual({
      paidBillPayments: { "rent_2026-12-01": true },
    });
  });

  it("clears an unchecked one", () => {
    expect(toPatch({ [paidBillKey("rent_2026-12-01")]: undefined })).toEqual({
      paidBillPayments: { "rent_2026-12-01": null },
    });
  });

  it("carries a balance edited at the same time", () => {
    expect(
      toPatch({
        [amountKey("accountBalances", "a1")]: 3200,
        [paidBillKey("rent_2026-12-01")]: true,
      }),
    ).toEqual({
      accountBalances: { a1: 3200 },
      paidBillPayments: { "rent_2026-12-01": true },
    });
  });
});

describe("shownInputs", () => {
  it("shows the stored inputs when nothing is edited", () => {
    expect(
      shownInputs(makeReconciliation({ accountBalances: { a1: 5 } }), {})
        .accountBalances,
    ).toEqual({ a1: 5 });
  });

  it("shows an edit over the stored value", () => {
    expect(
      shownInputs(makeReconciliation({ accountBalances: { a1: 5 } }), {
        [amountKey("accountBalances", "a1")]: 7,
      }).accountBalances,
    ).toEqual({ a1: 7 });
  });

  it("shows a cleared input as blank", () => {
    expect(
      shownInputs(makeReconciliation({ holdingBalances: { h1: 5 } }), {
        [amountKey("holdingBalances", "h1")]: undefined,
      }).holdingBalances,
    ).toEqual({ h1: undefined });
  });

  it("keeps a card's other stored balance beside an edit of one", () => {
    expect(
      shownInputs(
        makeReconciliation({
          cardBalances: { c1: { statementBalance: 310, totalBalance: 450 } },
        }),
        { [cardBalanceKey("c1", "totalBalance")]: 500 },
      ).cardBalances,
    ).toEqual({ c1: { statementBalance: 310, totalBalance: 500 } });
  });

  it("shows nothing entered for a month with no stored inputs", () => {
    expect(shownInputs(undefined, {})).toEqual({
      accountBalances: {},
      alreadyInvested: undefined,
      cardBalances: {},
      holdingBalances: {},
      paidBillPayments: {},
    });
  });

  it("shows a payment unchecked before that is stored", () => {
    expect(
      shownInputs(makeReconciliation({ paidBillPayments: { rent: true } }), {
        [paidBillKey("rent")]: undefined,
      }).paidBillPayments,
    ).toEqual({ rent: undefined });
  });
});

describe("a payment marked not paid (#1352)", () => {
  const edits = { [paidBillKey("rent")]: false };

  it("is sent as false, not cleared", () => {
    expect(toPatch(edits)).toEqual({ paidBillPayments: { rent: false } });
  });

  it("shows over a stored mark", () => {
    expect(
      shownInputs(
        makeReconciliation({ paidBillPayments: { rent: true } }),
        edits,
      ).paidBillPayments,
    ).toEqual({ rent: false });
  });
});

describe("editedIds", () => {
  it("lists the group's edited ids", () => {
    expect(
      editedIds(
        { "accountBalances/a1": 5, "holdingBalances/h1": 6 },
        "accountBalances",
      ),
    ).toEqual(["a1"]);
  });
});
