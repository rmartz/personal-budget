import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ADVANCED_SECTION_COPY } from "@/components/advanced-section/AdvancedSection";
import { BILL_DIALOG_COPY, BillDialog } from "@/components/bills/BillDialog";
import { BILL_FUNDING_COPY } from "@/components/bills/copy";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const NEXT_DUE_OPTIONAL = optionalLabelText(BILL_DIALOG_COPY.nextDueLabel);
const DEFAULT_NOTE = BILL_DIALOG_COPY.nextDueDefault({ day: "Feb 1" });
const NEXT_DUE_REQUIRED = FORM_ERRORS_COPY.requiredField({
  field: BILL_DIALOG_COPY.nextDueLabel,
});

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
      freeMoney={1000}
      {...props}
    />,
  );
  return { onSubmit };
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

function fillRent() {
  fill(BILL_DIALOG_COPY.nameLabel, "Rent");
  fill(BILL_DIALOG_COPY.amountLabel, "600");
}

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

const isSelected = (name: string) =>
  screen.getByRole("tab", { name }).getAttribute("aria-selected");

function renderEdit(isFixed: boolean) {
  return renderDialog({
    bill: {
      cadence: { anchorOn: "2026-12-01", every: 1, unit: "month" },
      isFixed,
      name: "Rent",
      periodAmount: 1800,
    },
    projectedFrom: () => ({ projectedFromAmount: 0 }),
  });
}

describe("BillDialog — the tab it opens on (#1346)", () => {
  it("is Same every time for a new Bill", () => {
    renderDialog();
    expect(isSelected(BILL_DIALOG_COPY.fixedLabel)).toBe("true");
  });

  it.each([
    [true, BILL_DIALOG_COPY.fixedLabel],
    [false, BILL_DIALOG_COPY.variesLabel],
  ])("is the edited Bill's own: fixed %s", (isFixed, label) => {
    renderEdit(isFixed);
    expect(isSelected(label)).toBe("true");
  });
});

describe("BillDialog — a new monthly Bill's blank Next due (#1346)", () => {
  it("says it stands for the 1st of next month", () => {
    renderDialog();
    openAdvanced();
    expect(screen.getByText(DEFAULT_NOTE)).toBeDefined();
  });

  it("saves the 1st of next month", async () => {
    const { onSubmit } = renderDialog();
    fillRent();
    click(BILL_DIALOG_COPY.createButton);
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          cadence: { anchorOn: "2027-02-01", every: 1, unit: "month" },
        }),
      );
    });
  });

  it("gives the funding hint and Already set aside it would if picked", () => {
    renderDialog();
    fillRent();
    openAdvanced();
    const figures = () => [
      screen.getByLabelText<HTMLInputElement>(
        optionalLabelText(BILL_DIALOG_COPY.setAsideLabel),
      ).value,
      screen.queryByText(BILL_FUNDING_COPY.aboutMonthly({ amount: "$600" }))
        ?.textContent,
    ];
    const whenBlank = figures();
    fill(NEXT_DUE_OPTIONAL, "2027-02-01");
    expect(whenBlank).toEqual(figures());
    expect(whenBlank).not.toContain(undefined);
  });

  it("drops the note once a day is picked", () => {
    renderDialog();
    openAdvanced();
    fill(NEXT_DUE_OPTIONAL, "2027-01-20");
    expect(screen.queryByText(DEFAULT_NOTE)).toBeNull();
  });

  it("saves the day picked over it", async () => {
    const { onSubmit } = renderDialog();
    fillRent();
    openAdvanced();
    fill(NEXT_DUE_OPTIONAL, "2027-01-20");
    click(BILL_DIALOG_COPY.createButton);
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          cadence: { anchorOn: "2027-01-20", every: 1, unit: "month" },
        }),
      );
    });
  });

  it("refuses a half-typed day rather than saving the default", () => {
    const { onSubmit } = renderDialog();
    fillRent();
    openAdvanced();
    const field = screen.getByLabelText<HTMLInputElement>(NEXT_DUE_OPTIONAL);
    Object.defineProperty(field, "validity", { value: { badInput: true } });
    click(BILL_DIALOG_COPY.createButton);
    expect(screen.getByText(BILL_DIALOG_COPY.nextDueInvalid)).toBeDefined();
    expect(screen.queryByText(DEFAULT_NOTE)).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("BillDialog — where Next due is still required (#1346)", () => {
  it("requires it once another period is picked", () => {
    const { onSubmit } = renderDialog();
    fillRent();
    fill(BILL_DIALOG_COPY.repeatLabel, "quarter");
    expect(screen.queryByText(DEFAULT_NOTE)).toBeNull();
    click(BILL_DIALOG_COPY.createButton);
    expect(screen.getByText(NEXT_DUE_REQUIRED)).toBeDefined();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("requires it when an edited monthly Bill's is cleared", () => {
    const { onSubmit } = renderEdit(true);
    openAdvanced();
    fill(BILL_DIALOG_COPY.nextDueLabel, "");
    click(BILL_DIALOG_COPY.saveButton);
    expect(screen.getByText(NEXT_DUE_REQUIRED)).toBeDefined();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
