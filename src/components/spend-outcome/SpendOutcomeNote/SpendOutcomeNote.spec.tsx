import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SpendOutcomeNote } from "@/components/spend-outcome/SpendOutcomeNote/SpendOutcomeNote";
import { SPEND_OUTCOME_NOTE_COPY } from "@/components/spend-outcome/SpendOutcomeNote/SpendOutcomeNote.copy";

afterEach(cleanup);

const NONE = { belowZero: 0, budgetOver: 0, fromInvested: 0 };

describe("SpendOutcomeNote", () => {
  it("warns when the spend takes cash below zero", () => {
    render(<SpendOutcomeNote outcome={{ ...NONE, belowZero: 40 }} />);
    expect(
      screen.getByText(SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$40.00" })),
    ).toBeDefined();
  });

  it("shows the below-zero warning in the warning colour", () => {
    render(<SpendOutcomeNote outcome={{ ...NONE, belowZero: 40 }} />);
    expect(screen.getByRole("status").className).toContain("text-amber-700");
  });

  it("notes, neutrally, what comes from the invested share", () => {
    render(<SpendOutcomeNote outcome={{ ...NONE, fromInvested: 50 }} />);
    expect(screen.getByRole("status").className).toContain(
      "text-muted-foreground",
    );
  });

  it("says what comes from the invested share", () => {
    render(<SpendOutcomeNote outcome={{ ...NONE, fromInvested: 50 }} />);
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.fromInvested({ amount: "$50.00" }),
      ),
    ).toBeDefined();
  });

  it("leaves the invested share to the warning once cash goes below zero", () => {
    render(
      <SpendOutcomeNote
        outcome={{ ...NONE, belowZero: 40, fromInvested: 50 }}
      />,
    );
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });

  it("notes, neutrally, a Budget going over", () => {
    render(
      <SpendOutcomeNote
        budgetName="Supermarket"
        outcome={{ ...NONE, budgetOver: 150 }}
      />,
    );
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.budgetOver({
          amount: "$150.00",
          budget: "Supermarket",
        }),
      ).className,
    ).toContain("text-muted-foreground");
  });

  it("puts the Budget note first, right under the Budget select", () => {
    render(
      <SpendOutcomeNote
        budgetName="Supermarket"
        outcome={{ ...NONE, belowZero: 40, budgetOver: 150 }}
      />,
    );
    expect(screen.getAllByRole("status")[0]?.textContent).toBe(
      SPEND_OUTCOME_NOTE_COPY.budgetOver({
        amount: "$150.00",
        budget: "Supermarket",
      }),
    );
  });

  it("carries the id the amount input points at", () => {
    const { container } = render(
      <SpendOutcomeNote id="amount-note" outcome={{ ...NONE, belowZero: 1 }} />,
    );
    expect(container.querySelector("#amount-note")).not.toBeNull();
  });

  it("says when the next period of a faster Budget pays for it (#1307)", () => {
    render(
      <SpendOutcomeNote
        budgetName="Supermarket"
        budgetNextOn="2027-01-11"
        outcome={{ ...NONE, budgetOver: 36 }}
      />,
    );
    expect(screen.getByRole("status").textContent).toBe(
      SPEND_OUTCOME_NOTE_COPY.budgetOverPeriod({
        amount: "$36.00",
        budget: "Supermarket",
        day: "Jan 11",
      }),
    );
  });
});
