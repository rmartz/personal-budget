import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BUDGET_DIALOG_COPY,
  BudgetDialog,
} from "@/components/budgets/BudgetDialog";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { TARGET_CASH_CAP_WARNING_COPY } from "@/components/savings-goals/TargetCashCapWarning/TargetCashCapWarning.copy";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

afterEach(cleanup);

const CAP_LABEL = optionalLabelText(BUDGET_DIALOG_COPY.amountLabel);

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
    fill(CAP_LABEL, "300");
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
    fill(CAP_LABEL, "300");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      FORM_ERRORS_COPY.requiredField({ field: BUDGET_DIALOG_COPY.nameLabel }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("says as soon as the cap is below the monthly amount", () => {
    renderDialog();
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fill(CAP_LABEL, "40");
    expect(screen.getByRole("alert").textContent).toBe(
      BUDGET_DIALOG_COPY.capBelowMonthly,
    );
  });

  it("hints that a cap below two months can't hold one ahead (#1156)", () => {
    renderDialog();
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fill(CAP_LABEL, "100");
    expect(
      screen.getByText(
        BUDGET_DIALOG_COPY.capBelowTwoMonths({ twoMonths: "$120.00" }),
      ),
    ).toBeDefined();
  });

  it("gives no two-month hint for a cap that holds two months", () => {
    renderDialog();
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fill(CAP_LABEL, "120");
    expect(
      screen.queryByText(
        BUDGET_DIALOG_COPY.capBelowTwoMonths({ twoMonths: "$120.00" }),
      ),
    ).toBeNull();
  });

  it("won't save a cap below the monthly amount", () => {
    const { onSubmit } = renderDialog();
    fill(BUDGET_DIALOG_COPY.nameLabel, "Eating Out");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fill(CAP_LABEL, "40");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("asks for an amount above zero", () => {
    renderDialog();
    fill(BUDGET_DIALOG_COPY.nameLabel, "Eating Out");
    fill(CAP_LABEL, "0");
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
    expect(screen.getByLabelText<HTMLInputElement>(CAP_LABEL).value).toBe(
      "120.00",
    );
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
      FORM_ERRORS_COPY.requiredField({
        field: BUDGET_DIALOG_COPY.monthlyField,
      }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("says when the budget couldn't be saved", async () => {
    renderDialog({ onSubmit: vi.fn().mockRejectedValue(new Error("offline")) });
    fill(BUDGET_DIALOG_COPY.nameLabel, "Eating Out");
    fill(CAP_LABEL, "300");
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
    expect(screen.getByLabelText<HTMLInputElement>(CAP_LABEL).value).toBe(
      "150.00",
    );
  });
});

describe("BudgetDialog — no cap (#1082)", () => {
  it("creates a budget with no cap when the cap is left blank", async () => {
    const { onSubmit } = renderDialog();
    fill(BUDGET_DIALOG_COPY.nameLabel, "Groceries");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "400");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        monthlyAmount: 400,
        name: "Groceries",
      });
    });
  });

  it("starts an edit of a budget with no cap blank", () => {
    renderDialog({ budget: { monthlyAmount: 400, name: "Groceries" } });
    expect(screen.getByLabelText<HTMLInputElement>(CAP_LABEL).value).toBe("");
  });

  it("saves a cleared cap as none", async () => {
    const { onSubmit } = renderDialog({
      budget: { monthlyAmount: 40, name: "Clothes", targetAmount: 120 },
    });
    fill(CAP_LABEL, "");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.saveButton }),
    );
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        monthlyAmount: 40,
        name: "Clothes",
      });
    });
  });

  it("explains a blank cap under the field", () => {
    renderDialog();
    expect(
      screen.getByLabelText(CAP_LABEL).getAttribute("aria-describedby"),
    ).toContain(
      screen.getByText(BUDGET_DIALOG_COPY.capHint).getAttribute("id"),
    );
  });
});

describe("BudgetDialog — what a new budget starts with (#1068)", () => {
  function enter(monthly: string, cap: string) {
    fill(BUDGET_DIALOG_COPY.monthlyLabel, monthly);
    fill(CAP_LABEL, cap);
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

  it("says nothing until the monthly amount is entered", () => {
    renderDialog({ freeMoney: 500 });
    fill(CAP_LABEL, "300");
    expect(openingNote()).toBeUndefined();
  });

  it("says what a budget with no cap starts with", () => {
    renderDialog({ freeMoney: 500 });
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    expect(openingNote()?.textContent).toBe(
      BUDGET_DIALOG_COPY.openingFunded("$60.00"),
    );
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
    const ledger = { cashCap: 250, name: "Dining" };
    const warning = TARGET_CASH_CAP_WARNING_COPY.message({
      cashCap: "$250.00",
      ledgerName: "Dining",
    });

    it("warns when the cap typed is above the ledger's cash cap", () => {
      renderDialog({ ledger });
      fill(CAP_LABEL, "300");
      expect(screen.getByText(warning)).toBeDefined();
    });

    it("doesn't warn when the cap typed is within the cash cap", () => {
      renderDialog({ ledger });
      fill(CAP_LABEL, "200");
      expect(screen.queryByText(warning)).toBeNull();
    });

    it("ties the warning to the cap input", () => {
      renderDialog({ ledger });
      fill(CAP_LABEL, "300");
      const input = screen.getByLabelText(CAP_LABEL);
      const warningId = screen.getByText(warning).closest("p")?.id;
      expect(input.getAttribute("aria-describedby")?.split(" ")).toContain(
        warningId,
      );
    });

    it("doesn't save over-cap budgets any differently", async () => {
      const { onSubmit } = renderDialog({ ledger });
      fill(BUDGET_DIALOG_COPY.nameLabel, "Eating Out");
      fill(CAP_LABEL, "300");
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
