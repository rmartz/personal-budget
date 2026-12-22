import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BUDGET_DIALOG_COPY,
  BudgetDialog,
} from "@/components/budgets/BudgetDialog";
import { TARGET_CASH_CAP_WARNING_COPY } from "@/components/savings-goals/TargetCashCapWarning/TargetCashCapWarning.copy";

afterEach(cleanup);

function renderDialog(props: Partial<Parameters<typeof BudgetDialog>[0]> = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  const onOpenChange = vi.fn();
  render(
    <BudgetDialog
      open={true}
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      {...props}
    />,
  );
  return { onSubmit, onOpenChange };
}

/**
 * The note on what a new budget starts with. The cash-cap warning is a live
 * region too, always in the page, so it is left out.
 */
function openingNote() {
  return screen
    .queryAllByRole("status")
    .find((region) => !region.id.endsWith("-cash-cap"));
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("BudgetDialog", () => {
  it("creates a budget with its name, monthly amount and cap", async () => {
    const { onSubmit } = renderDialog();
    fill(BUDGET_DIALOG_COPY.nameLabel, "  Eating Out ");
    fill(BUDGET_DIALOG_COPY.amountLabel, "300");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        monthlyAmount: 60,
        name: "Eating Out",
        targetAmount: 300,
      });
    });
  });

  it("asks for a name", () => {
    const { onSubmit } = renderDialog();
    fill(BUDGET_DIALOG_COPY.amountLabel, "300");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      BUDGET_DIALOG_COPY.nameRequired,
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("says as soon as the cap is below the monthly amount", () => {
    renderDialog();
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fill(BUDGET_DIALOG_COPY.amountLabel, "40");
    expect(screen.getByRole("alert").textContent).toBe(
      BUDGET_DIALOG_COPY.capBelowMonthly,
    );
  });

  it("won't save a cap below the monthly amount", () => {
    const { onSubmit } = renderDialog();
    fill(BUDGET_DIALOG_COPY.nameLabel, "Eating Out");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fill(BUDGET_DIALOG_COPY.amountLabel, "40");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("asks for an amount above zero", () => {
    renderDialog();
    fill(BUDGET_DIALOG_COPY.nameLabel, "Eating Out");
    fill(BUDGET_DIALOG_COPY.amountLabel, "0");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      BUDGET_DIALOG_COPY.amountInvalid,
    );
  });

  it("starts an edit from the budget's cap", () => {
    renderDialog({
      budget: { monthlyAmount: 40, name: "Clothes", targetAmount: 120 },
    });
    expect(
      screen.getByLabelText<HTMLInputElement>(BUDGET_DIALOG_COPY.amountLabel)
        .value,
    ).toBe("120.00");
  });

  it("starts an edit from the budget's monthly amount", () => {
    renderDialog({
      budget: { monthlyAmount: 40, name: "Clothes", targetAmount: 120 },
    });
    expect(
      screen.getByLabelText<HTMLInputElement>(BUDGET_DIALOG_COPY.monthlyLabel)
        .value,
    ).toBe("40.00");
  });

  it("asks for a monthly amount", () => {
    const { onSubmit } = renderDialog({
      budget: { name: "Clothes", targetAmount: 120 },
    });
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.saveButton }),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      BUDGET_DIALOG_COPY.amountInvalid,
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("says when the budget couldn't be saved", async () => {
    renderDialog({ onSubmit: vi.fn().mockRejectedValue(new Error("offline")) });
    fill(BUDGET_DIALOG_COPY.nameLabel, "Eating Out");
    fill(BUDGET_DIALOG_COPY.amountLabel, "300");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      BUDGET_DIALOG_COPY.submitError,
    );
  });

  it("starts each opening from the budget as it is now", () => {
    const props = {
      onOpenChange: vi.fn(),
      onSubmit: vi.fn().mockResolvedValue(undefined),
    };
    const { rerender } = render(
      <BudgetDialog
        {...props}
        open={false}
        budget={{ name: "Clothes", targetAmount: 120 }}
      />,
    );
    rerender(
      <BudgetDialog
        {...props}
        open={true}
        budget={{ name: "Clothes", targetAmount: 150 }}
      />,
    );
    expect(
      screen.getByLabelText<HTMLInputElement>(BUDGET_DIALOG_COPY.amountLabel)
        .value,
    ).toBe("150.00");
  });
});

describe("BudgetDialog — what a new budget starts with (#1068)", () => {
  function enter(monthly: string, cap: string) {
    fill(BUDGET_DIALOG_COPY.monthlyLabel, monthly);
    fill(BUDGET_DIALOG_COPY.amountLabel, cap);
  }

  it("says it starts with its monthly amount when free cash covers it", () => {
    renderDialog({ freeMoney: 500 });
    enter("60", "300");
    expect(openingNote()?.textContent).toBe(
      BUDGET_DIALOG_COPY.openingFunded("$60.00"),
    );
  });

  it("warns when free cash covers only part of its first month", () => {
    renderDialog({ freeMoney: 40 });
    enter("60", "300");
    expect(openingNote()?.textContent).toBe(
      BUDGET_DIALOG_COPY.openingPartlyFunded("$40.00", "$60.00"),
    );
  });

  it("warns when the ledger has no free cash", () => {
    renderDialog({ freeMoney: -25 });
    enter("60", "300");
    expect(openingNote()?.textContent).toBe(
      BUDGET_DIALOG_COPY.openingUnfunded("$60.00"),
    );
  });

  it("says nothing until both amounts are entered", () => {
    renderDialog({ freeMoney: 500 });
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    expect(openingNote()).toBeUndefined();
  });

  it("says nothing while the ledger's free cash is unknown", () => {
    renderDialog();
    enter("60", "300");
    expect(openingNote()).toBeUndefined();
  });

  it("says nothing when editing a budget", () => {
    renderDialog({
      budget: { monthlyAmount: 60, name: "Clothes", targetAmount: 300 },
      freeMoney: 0,
    });
    expect(openingNote()).toBeUndefined();
  });

  describe("cash-cap warning (#1062)", () => {
    const warning = TARGET_CASH_CAP_WARNING_COPY.message("$250.00");

    it("warns when the cap typed is above the ledger's cash cap", () => {
      renderDialog({ cashCap: 250 });
      fill(BUDGET_DIALOG_COPY.amountLabel, "300");
      expect(screen.getByText(warning)).toBeDefined();
    });

    it("doesn't warn when the cap typed is within the cash cap", () => {
      renderDialog({ cashCap: 250 });
      fill(BUDGET_DIALOG_COPY.amountLabel, "200");
      expect(screen.queryByText(warning)).toBeNull();
    });

    it("ties the warning to the cap input", () => {
      renderDialog({ cashCap: 250 });
      fill(BUDGET_DIALOG_COPY.amountLabel, "300");
      const input = screen.getByLabelText(BUDGET_DIALOG_COPY.amountLabel);
      const warningId = screen.getByText(warning).closest("p")?.id;
      expect(input.getAttribute("aria-describedby")?.split(" ")).toContain(
        warningId,
      );
    });

    it("doesn't save over-cap budgets any differently", async () => {
      const { onSubmit } = renderDialog({ cashCap: 250 });
      fill(BUDGET_DIALOG_COPY.nameLabel, "Eating Out");
      fill(BUDGET_DIALOG_COPY.amountLabel, "300");
      fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
      fireEvent.click(
        screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
      );
      await vi.waitFor(() => {
        expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
          monthlyAmount: 60,
          name: "Eating Out",
          targetAmount: 300,
        });
      });
    });
  });
});
