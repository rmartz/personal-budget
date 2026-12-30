import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { RECONCILE_CLOSED_BILLS_COPY as BILLS_COPY } from "@/components/reconcile/ReconcileClosedBills";
import { ReconcileClosedInputsView } from "@/components/reconcile/ReconcileClosedInputsView";
import { RECONCILE_CLOSED_INPUTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileClosedInputsView.copy";
import type { ClosedMonth } from "@/lib/firebase/schema/closed-months";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";
import { makeClosedMonth } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

function listText(closed: ClosedMonth, name: string) {
  render(<ReconcileClosedInputsView closed={closed} />);
  return screen.getByRole("list", { name }).textContent;
}

describe("ReconcileClosedInputsView", () => {
  it("shows each account's balance", () => {
    expect(listText(makeClosedMonth(), COPY.accountsHeading)).toBe(
      "Checking$5,000.00",
    );
  });

  it("shows an account not entered as such", () => {
    expect(
      listText(
        makeClosedMonth({ accounts: [{ id: "a2", name: "Savings" }] }),
        COPY.accountsHeading,
      ),
    ).toBe(`Savings${COPY.notEntered}`);
  });

  it("marks an estimated bill", () => {
    render(<ReconcileClosedInputsView closed={makeClosedMonth()} />);
    expect(screen.getByText("Electric").closest("li")?.textContent).toContain(
      COPY.estimatedMarker,
    );
  });

  const phone = (dueOn: string) => ({
    amount: 60,
    billId: "phone",
    dueOn,
    estimated: false,
    id: `phone_${dueOn}`,
    ledgerId: "home",
    name: "Phone",
  });

  it("lists the month's Bills, each due date under its Bill (#1291)", () => {
    expect(
      listText(
        makeClosedMonth({
          expenses: [phone("2027-01-05"), phone("2027-01-19")],
        }),
        COPY.billsHeading,
      ),
    ).toBe("PhoneJan 5$60.00Jan 19$60.00");
  });

  it("shows a month closed before Bills had due dates as it did", () => {
    expect(listText(makeClosedMonth(), COPY.expensesHeading)).toBe(
      `Rent$1,900.00Electric${BILLS_COPY.estimatedMarker} ${BILLS_COPY.estimatedHint}$95.00`,
    );
  });

  it("shows both of a card's balances", () => {
    expect(listText(makeClosedMonth(), COPY.cardsHeading)).toBe(
      `Rewards Card${COPY.statementBalanceLabel} $480.00${COPY.totalBalanceLabel} $730.00`,
    );
  });

  it("marks a blank total the month counted as the statement", () => {
    expect(
      listText(
        makeClosedMonth({
          cards: [{ id: "c1", name: "Rewards Card", statementBalance: 480 }],
        }),
        COPY.cardsHeading,
      ),
    ).toContain(COPY.estimatedMarker);
  });

  it("does not mark an entered total", () => {
    expect(listText(makeClosedMonth(), COPY.cardsHeading)).not.toContain(
      COPY.estimatedMarker,
    );
  });

  it("shows the counted total of a blank one", () => {
    expect(
      listText(
        makeClosedMonth({
          cards: [{ id: "c1", name: "Rewards Card", statementBalance: 480 }],
        }),
        COPY.cardsHeading,
      ),
    ).toContain(`${COPY.totalBalanceLabel} $480.00`);
  });

  it("leaves a blank total unentered when the month listed it missing", () => {
    const closed = makeClosedMonth({
      cards: [{ id: "c1", name: "Rewards Card", statementBalance: 480 }],
    });
    closed.outcome.missingCardIds = ["c1"];
    expect(listText(closed, COPY.cardsHeading)).toContain(
      `${COPY.totalBalanceLabel} ${COPY.notEntered}`,
    );
  });

  it("shows what was already invested", () => {
    expect(listText(makeClosedMonth(), COPY.holdingsHeading)).toContain(
      `${COPY.alreadyInvestedLabel}$130.00`,
    );
  });

  it("leaves out the bills when the month counted none", () => {
    render(
      <ReconcileClosedInputsView closed={makeClosedMonth({ expenses: [] })} />,
    );
    expect(
      screen.queryByRole("list", { name: COPY.expensesHeading }),
    ).toBeNull();
  });
});

describe("ReconcileClosedInputsView — Bills just outside the month (#1360)", () => {
  it("lists them apart, with what was held", () => {
    expect(
      listText(
        makeClosedMonth({
          nearbyExpenses: [
            {
              amount: 1900,
              dueOn: "2027-02-01",
              estimated: false,
              id: "rent_2027-02-01",
              name: "Rent",
            },
          ],
          outcome: {
            ...makeClosedMonth().outcome,
            result: makeReconciliationResult({
              nearbyBills: {
                held: [{ amount: 700, id: "rent_2027-02-01" }],
                stillToCome: 1200,
              },
            }),
          },
        }),
        COPY.nearbyBillsHeading,
      ),
    ).toBe("RentFeb 1$700.00 held$1,900.00");
  });

  it("shows no such list for a month that held none", () => {
    render(<ReconcileClosedInputsView closed={makeClosedMonth()} />);
    expect(screen.queryByText(COPY.nearbyBillsHeading)).toBeNull();
  });
});
