import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ADVANCED_SECTION_COPY } from "@/components/advanced-section/AdvancedSection";
import { BILL_DIALOG_COPY, BillDialog } from "@/components/bills/BillDialog";
import { BILL_FUNDING_COPY } from "@/components/bills/copy";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const SET_ASIDE_LABEL = optionalLabelText(BILL_DIALOG_COPY.setAsideLabel);

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date("2027-01-10T12:00:00"));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderDialog(props: Partial<Parameters<typeof BillDialog>[0]> = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <BillDialog
      open={true}
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      accounts={[]}
      cards={[]}
      {...props}
    />,
  );
  return { onSubmit };
}

function openTab(name: string) {
  fireEvent.click(screen.getByRole("tab", { name }));
}

/** Shows the fields under Advanced. */
function openAdvanced() {
  fireEvent.click(
    screen.getByRole("button", { name: ADVANCED_SECTION_COPY.title }),
  );
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

/** A $600 Bill due every 6 months, next due in March, that varies. */
function fillInsurance() {
  openTab(BILL_DIALOG_COPY.variesLabel);
  fill(BILL_DIALOG_COPY.nameLabel, "Car Insurance");
  fill(BILL_DIALOG_COPY.estimatedAmountLabel, "600");
  fill(BILL_DIALOG_COPY.repeatLabel, "halfYear");
  fill(BILL_DIALOG_COPY.nextDueLabel, "2027-03-03");
}

function submit() {
  fireEvent.click(
    screen.getByRole("button", { name: BILL_DIALOG_COPY.createButton }),
  );
}

describe("BillDialog (#1291)", () => {
  it("offers no Delete on a new Bill", () => {
    renderDialog();
    expect(
      screen.queryByRole("button", { name: BILL_DIALOG_COPY.deleteButton }),
    ).toBeNull();
  });

  it("sets aside the prorated amount by default", async () => {
    const { onSubmit } = renderDialog({ freeMoney: 1000 });
    fillInsurance();
    submit();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        cadence: { anchorOn: "2027-03-03", every: 6, unit: "month" },
        isFixed: false,
        name: "Car Insurance",
        periodAmount: 600,
        setAside: 300,
      });
    });
  });

  it("says what the Bill then collects a month", () => {
    renderDialog({ freeMoney: 1000 });
    fillInsurance();
    expect(
      screen.getByText(BILL_FUNDING_COPY.aboutMonthly({ amount: "$100" })),
    ).toBeDefined();
  });

  it("caps the default at the free money and spreads the rest until due", () => {
    renderDialog({ freeMoney: 120 });
    fillInsurance();
    expect(
      screen.getByText(
        BILL_FUNDING_COPY.aboutMonthlyUntil({
          amount: "$160",
          month: "March",
          then: "$100",
        }),
      ),
    ).toBeDefined();
  });

  it("refuses more set aside than the Ledger has free", () => {
    const { onSubmit } = renderDialog({ freeMoney: 120 });
    fillInsurance();
    openAdvanced();
    fill(SET_ASIDE_LABEL, "200");
    submit();
    expect(
      screen.getByText(
        BILL_DIALOG_COPY.setAsideAboveFree({ amount: "$120.00" }),
      ),
    ).toBeDefined();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("refuses more set aside than the Bill can hold", () => {
    const { onSubmit } = renderDialog({ freeMoney: 5000 });
    fillInsurance();
    openAdvanced();
    fill(SET_ASIDE_LABEL, "700");
    submit();
    expect(
      screen.getByText(
        BILL_DIALOG_COPY.setAsideAboveCap({ amount: "$600.00" }),
      ),
    ).toBeDefined();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each([
    BILL_DIALOG_COPY.nameLabel,
    BILL_DIALOG_COPY.amountLabel,
    BILL_DIALOG_COPY.nextDueLabel,
  ])("requires %s", (field) => {
    renderDialog({ freeMoney: 0 });
    fill(BILL_DIALOG_COPY.repeatLabel, "halfYear");
    submit();
    expect(
      screen.getByText(FORM_ERRORS_COPY.requiredField({ field })),
    ).toBeDefined();
  });

  it("saves nothing while a required field is blank", () => {
    const { onSubmit } = renderDialog({ freeMoney: 0 });
    submit();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("refuses a new Bill next due before today", () => {
    renderDialog({ freeMoney: 0 });
    fillInsurance();
    fill(BILL_DIALOG_COPY.nextDueLabel, "2027-01-01");
    submit();
    expect(screen.getByText(BILL_DIALOG_COPY.nextDueBeforeToday)).toBeDefined();
  });

  it("keeps the amount when the tab changes", () => {
    renderDialog({ freeMoney: 0 });
    fillInsurance();
    openTab(BILL_DIALOG_COPY.fixedLabel);
    expect(
      screen.getByLabelText<HTMLInputElement>(BILL_DIALOG_COPY.amountLabel)
        .value,
    ).toBe("600.00");
  });

  it("saves the open tab's kind of Bill", async () => {
    const { onSubmit } = renderDialog({ freeMoney: 0 });
    fillInsurance();
    openTab(BILL_DIALOG_COPY.fixedLabel);
    submit();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ isFixed: true }),
      );
    });
  });

  it("says a varying Bill's amount is an estimate", () => {
    renderDialog({ freeMoney: 0 });
    openTab(BILL_DIALOG_COPY.variesLabel);
    expect(
      screen.getByText(BILL_DIALOG_COPY.estimatedAmountHint),
    ).toBeDefined();
  });

  it("leaves a new Bill's due date to be selected", () => {
    renderDialog({ freeMoney: 0 });
    openAdvanced();
    expect(screen.getByText(BILL_DIALOG_COPY.dueDatePlaceholder)).toBeDefined();
  });

  it("asks for the second day of a twice-a-month Bill", () => {
    renderDialog({ freeMoney: 0 });
    fillInsurance();
    fill(BILL_DIALOG_COPY.repeatLabel, "twiceMonthly");
    fill(optionalLabelText(BILL_DIALOG_COPY.secondDayLabel), "3");
    submit();
    expect(screen.getByText(BILL_DIALOG_COPY.secondDayInvalid)).toBeDefined();
  });

  it("edits a Bill without asking what is set aside", async () => {
    const { onSubmit } = renderDialog({
      bill: {
        cadence: { anchorOn: "2026-12-01", every: 1, unit: "month" },
        isFixed: true,
        name: "Rent",
        periodAmount: 1800,
      },
      projectedFrom: () => ({ projectedFromAmount: 0 }),
    });
    openAdvanced();
    expect(screen.queryByLabelText(SET_ASIDE_LABEL)).toBeNull();
    fill(BILL_DIALOG_COPY.amountLabel, "1850");
    fireEvent.click(
      screen.getByRole("button", { name: BILL_DIALOG_COPY.saveButton }),
    );
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ periodAmount: 1850, setAside: 0 }),
      );
    });
  });

  describe("a Bill due on the 31st, edited in February", () => {
    const cadence = {
      anchorOn: "2026-08-31",
      every: 1,
      unit: "month",
    } as const;

    function renderEdit() {
      vi.setSystemTime(new Date("2027-02-10T12:00:00"));
      return renderDialog({
        bill: { cadence, isFixed: true, name: "Rent", periodAmount: 1800 },
        projectedFrom: () => ({ projectedFromAmount: 0 }),
      });
    }

    it("shows its next due day", () => {
      renderEdit();
      openAdvanced();
      expect(
        screen.getByLabelText<HTMLInputElement>(BILL_DIALOG_COPY.nextDueLabel)
          .value,
      ).toBe("2027-02-28");
    });

    it("says it is still due on the 31st", () => {
      renderEdit();
      openAdvanced();
      expect(
        screen.getByText(BILL_DIALOG_COPY.monthEndKept({ day: 31 })),
      ).toBeDefined();
    });

    it("says when a new schedule moves it off the 31st", () => {
      renderEdit();
      fill(BILL_DIALOG_COPY.repeatLabel, "twiceMonthly");
      expect(
        screen.getByText(BILL_DIALOG_COPY.monthEndMoved({ day: 28, from: 31 })),
      ).toBeDefined();
    });

    it("saves its schedule unchanged", async () => {
      const { onSubmit } = renderEdit();
      fireEvent.click(
        screen.getByRole("button", { name: BILL_DIALOG_COPY.saveButton }),
      );
      await vi.waitFor(() => {
        expect(onSubmit).toHaveBeenCalledWith(
          expect.objectContaining({ cadence }),
        );
      });
    });
  });

  describe("a new schedule over edited payments", () => {
    const rent = {
      cadence: { anchorOn: "2026-12-01", every: 1, unit: "month" as const },
      isFixed: false,
      name: "Rent",
      periodAmount: 1800,
    };

    it("says it re-plans them, skipped ones too", () => {
      renderDialog({
        bill: rent,
        editedUpcomingCount: 1,
        projectedFrom: () => ({ projectedFromAmount: 0 }),
      });
      openAdvanced();
      fill(BILL_DIALOG_COPY.nextDueLabel, "2027-02-03");
      expect(
        screen.getByText(BILL_DIALOG_COPY.replansPayments({ edited: 1 })),
      ).toBeDefined();
    });

    it("says it re-plans a new schedule with nothing edited", () => {
      renderDialog({
        bill: rent,
        editedUpcomingCount: 0,
        projectedFrom: () => ({ projectedFromAmount: 0 }),
      });
      openAdvanced();
      fill(BILL_DIALOG_COPY.nextDueLabel, "2027-02-03");
      expect(
        screen.getByText(BILL_DIALOG_COPY.replansPayments({ edited: 0 })),
      ).toBeDefined();
    });

    it("says nothing on the same schedule", () => {
      renderDialog({
        bill: rent,
        editedUpcomingCount: 1,
        projectedFrom: () => ({ projectedFromAmount: 0 }),
      });
      fill(BILL_DIALOG_COPY.estimatedAmountLabel, "1850");
      expect(
        screen.queryByText(BILL_DIALOG_COPY.replansPayments({ edited: 1 })),
      ).toBeNull();
    });
  });
});
