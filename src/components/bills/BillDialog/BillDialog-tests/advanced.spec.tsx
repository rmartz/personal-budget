import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ADVANCED_SECTION_COPY } from "@/components/advanced-section/AdvancedSection";
import { BILL_DIALOG_COPY, BillDialog } from "@/components/bills/BillDialog";
import { BILL_PAID_FROM_COPY } from "@/components/bills/copy";
import { EXPENSE_PAID_FROM_FIELD_COPY } from "@/components/expenses/ExpensePaidFromField";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import type { BillInput } from "@/lib/bills/bill-input";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date("2027-01-10T12:00:00"));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const accounts = [
  {
    id: "thrift",
    name: "Thrift Checking",
    tier: ReconciliationAccountTier.ShortTerm,
  },
];
const PAID_FROM_THRIFT = BILL_PAID_FROM_COPY.account({
  account: "Thrift Checking",
});
const NEXT_DUE = BILL_DIALOG_COPY.nextDueLabel;
const NEXT_DUE_OPTIONAL = optionalLabelText(NEXT_DUE);
const SET_ASIDE = optionalLabelText(BILL_DIALOG_COPY.setAsideLabel);

const rent: BillInput = {
  cadence: { anchorOn: "2026-12-05", every: 1, unit: "month" },
  isFixed: true,
  name: "Rent",
  payingAccountId: "thrift",
  periodAmount: 1800,
};
const phone: BillInput = {
  ...rent,
  cadence: { anchorOn: "2027-01-12", every: 2, unit: "week" },
  payingAccountId: undefined,
};

function dialog(props: Partial<Parameters<typeof BillDialog>[0]> = {}) {
  return (
    <BillDialog
      open={true}
      onOpenChange={vi.fn()}
      onSubmit={vi.fn().mockResolvedValue(undefined)}
      accounts={accounts}
      cards={[]}
      freeMoney={1000}
      projectedFrom={() => ({ projectedFromAmount: 0 })}
      {...props}
    />
  );
}

const advanced = () =>
  screen.getByRole("button", { name: ADVANCED_SECTION_COPY.title });
const isOpen = () => advanced().getAttribute("aria-expanded") === "true";
const openAdvanced = () => fireEvent.click(advanced());

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

/** The line under the collapsed section's button. */
const summary = () =>
  document.getElementById(advanced().getAttribute("aria-describedby") ?? "")
    ?.textContent;

type SummaryParts = Parameters<typeof BILL_DIALOG_COPY.advancedSummary>[0];
const summaryOf = (parts: Partial<SummaryParts>) =>
  BILL_DIALOG_COPY.advancedSummary({
    due: parts.due,
    monthEndDay: parts.monthEndDay,
    paidFrom: parts.paidFrom,
    setAside: parts.setAside,
  });

/** Whether a field is out of the section, or in it and open. */
const isShown = (label: string) =>
  screen.getByLabelText(label).closest("[hidden]") === null;

describe("BillDialog — Advanced (#1349)", () => {
  it.each([
    ["a new Bill", undefined],
    ["an edited Bill with a payer chosen", rent],
  ])("starts collapsed for %s", (_name, bill) => {
    render(dialog({ bill }));
    expect(isOpen()).toBe(false);
  });

  it("is collapsed again when the dialog reopens", async () => {
    const { rerender } = render(dialog());
    openAdvanced();
    rerender(dialog({ open: false }));
    await vi.waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    rerender(dialog());
    expect(isOpen()).toBe(false);
  });

  it("says a new monthly Bill's default day and payer", () => {
    render(dialog());
    expect(summary()).toBe(
      summaryOf({ due: "Feb 1", paidFrom: BILL_PAID_FROM_COPY.primary }),
    );
  });

  it("says an edited Bill's day and payer", () => {
    render(dialog({ bill: rent }));
    expect(summary()).toBe(
      summaryOf({ due: "Feb 5", paidFrom: PAID_FROM_THRIFT }),
    );
  });

  it("says the usual day when a shorter month moves the next one", () => {
    vi.setSystemTime(new Date("2027-02-10T12:00:00"));
    const cadence = {
      anchorOn: "2026-08-31",
      every: 1,
      unit: "month",
    } as const;
    render(dialog({ bill: { ...rent, cadence } }));
    expect(summary()).toBe(
      summaryOf({
        due: "Feb 28",
        monthEndDay: { day: 31, kind: "kept" },
        paidFrom: PAID_FROM_THRIFT,
      }),
    );
  });

  it("says when changing to monthly moves the day for good", () => {
    const cadence = {
      anchorOn: "2026-08-31",
      every: 6,
      unit: "month",
    } as const;
    render(dialog({ bill: { ...rent, cadence } }));
    fill(BILL_DIALOG_COPY.repeatLabel, "month");
    expect(summary()).toBe(
      summaryOf({
        due: "Feb 28",
        monthEndDay: { day: 28, from: 31, kind: "moved" },
        paidFrom: PAID_FROM_THRIFT,
      }),
    );
  });

  it("says what is already set aside, without a due day outside it", () => {
    render(dialog());
    fill(BILL_DIALOG_COPY.repeatLabel, "quarter");
    openAdvanced();
    fill(SET_ASIDE, "50");
    openAdvanced();
    expect(summary()).toBe(
      summaryOf({
        paidFrom: BILL_PAID_FROM_COPY.primary,
        setAside: "$50.00",
      }),
    );
  });

  it("says to wait until the Accounts load", () => {
    render(dialog({ accounts: undefined, bill: phone }));
    expect(summary()).toBe(EXPENSE_PAID_FROM_FIELD_COPY.notLoaded);
  });

  it("still says what it knows until the Accounts load", () => {
    render(dialog({ accounts: undefined }));
    expect(summary()).toBe(
      summaryOf({ due: "Feb 1" }) + EXPENSE_PAID_FROM_FIELD_COPY.notLoaded,
    );
  });

  it("is left out when an edit has nothing to put in it", () => {
    render(dialog({ accounts: [], bill: phone }));
    expect(
      screen.queryByRole("button", { name: ADVANCED_SECTION_COPY.title }),
    ).toBeNull();
  });

  it("opens on an error inside", () => {
    render(dialog());
    fill(BILL_DIALOG_COPY.nameLabel, "Rent");
    fill(BILL_DIALOG_COPY.amountLabel, "100");
    openAdvanced();
    fill(SET_ASIDE, "5000");
    openAdvanced();
    fireEvent.click(
      screen.getByRole("button", { name: BILL_DIALOG_COPY.createButton }),
    );
    expect(
      screen.getByText(
        BILL_DIALOG_COPY.setAsideAboveFree({ amount: "$1,000.00" }),
      ),
    ).toBeDefined();
    expect(isOpen()).toBe(true);
  });

  it("opens on a missing day inside", () => {
    render(dialog({ bill: rent }));
    openAdvanced();
    fill(NEXT_DUE, "");
    openAdvanced();
    fireEvent.click(
      screen.getByRole("button", { name: BILL_DIALOG_COPY.saveButton }),
    );
    expect(
      screen.getByText(FORM_ERRORS_COPY.requiredField({ field: NEXT_DUE })),
    ).toBeDefined();
    expect(isOpen()).toBe(true);
  });

  it("opens on a half-typed day inside, rather than saving the default", () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(dialog({ onSubmit }));
    fill(BILL_DIALOG_COPY.nameLabel, "Rent");
    fill(BILL_DIALOG_COPY.amountLabel, "100");
    openAdvanced();
    Object.defineProperty(
      screen.getByLabelText(NEXT_DUE_OPTIONAL),
      "validity",
      { value: { badInput: true } },
    );
    openAdvanced();
    fireEvent.click(
      screen.getByRole("button", { name: BILL_DIALOG_COPY.createButton }),
    );
    expect(screen.getByText(BILL_DIALOG_COPY.nextDueInvalid)).toBeDefined();
    expect(isOpen()).toBe(true);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("stays collapsed on an error outside it", () => {
    render(dialog());
    fireEvent.click(
      screen.getByRole("button", { name: BILL_DIALOG_COPY.createButton }),
    );
    expect(isOpen()).toBe(false);
  });
});

describe("BillDialog — where Next due is (#1349)", () => {
  it("is under Advanced for a monthly Bill", () => {
    render(dialog());
    expect(isShown(NEXT_DUE_OPTIONAL)).toBe(false);
    openAdvanced();
    expect(isShown(NEXT_DUE_OPTIONAL)).toBe(true);
  });

  it("is a required field beside Repeats for any other", () => {
    render(dialog());
    fill(BILL_DIALOG_COPY.repeatLabel, "year");
    fireEvent.click(
      screen.getByRole("button", { name: BILL_DIALOG_COPY.createButton }),
    );
    expect(
      screen.getByText(FORM_ERRORS_COPY.requiredField({ field: NEXT_DUE })),
    ).toBeDefined();
    expect(isOpen()).toBe(false);
  });

  it("keeps the day picked as Repeats moves it out and back", () => {
    render(dialog());
    openAdvanced();
    fill(NEXT_DUE_OPTIONAL, "2027-01-20");
    fill(BILL_DIALOG_COPY.repeatLabel, "quarter");
    expect(screen.getByLabelText<HTMLInputElement>(NEXT_DUE).value).toBe(
      "2027-01-20",
    );
    fill(BILL_DIALOG_COPY.repeatLabel, "month");
    openAdvanced();
    expect(summary()).toContain("Jan 20");
  });

  it("leaves the focus on Repeats as it moves", () => {
    render(dialog());
    const repeats = screen.getByLabelText(BILL_DIALOG_COPY.repeatLabel);
    repeats.focus();
    fill(BILL_DIALOG_COPY.repeatLabel, "quarter");
    expect(document.activeElement).toBe(repeats);
  });

  it("keeps Paid from under Advanced either way", () => {
    render(dialog({ bill: phone }));
    expect(isShown(EXPENSE_PAID_FROM_FIELD_COPY.label)).toBe(false);
    openAdvanced();
    expect(isShown(EXPENSE_PAID_FROM_FIELD_COPY.label)).toBe(true);
  });
});
