import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AddBillDialog } from "@/components/bills/AddBillDialog";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { todayCalendarDay } from "@/lib/dates";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const mocks = vi.hoisted(() => ({ addBill: vi.fn(), goalsArgs: vi.fn() }));

vi.mock("@/hooks/use-bills", () => ({
  useBillActions: () => ({ addBill: mocks.addBill }),
}));
vi.mock("@/hooks/use-funded-savings-goals", () => ({
  useFundedSavingsGoals: (...args: unknown[]) => {
    mocks.goalsArgs(...args);
    return { available: 0, posted: [], records: [] };
  },
}));
vi.mock("@/hooks/use-opening-free-money", () => ({
  useOpeningFreeMoney: () => 0,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.addBill.mockResolvedValue(undefined);
});
afterEach(cleanup);

const TWO_LEDGERS = [
  { id: "home", name: "Home" },
  { id: "pets", name: "Pets" },
];

function renderDialog(ledgers = TWO_LEDGERS) {
  const onClose = vi.fn();
  render(
    <AddBillDialog
      accounts={[]}
      cards={[]}
      ledgers={ledgers}
      onClose={onClose}
      openedAt={new Date("2027-01-10T12:00:00.000Z")}
      uid="uid-1"
    />,
  );
  return { onClose };
}

const chooseLedger = (id: string) =>
  fireEvent.change(screen.getByLabelText(BILL_DIALOG_COPY.ledgerLabel), {
    target: { value: id },
  });

function submit() {
  fireEvent.change(screen.getByLabelText(BILL_DIALOG_COPY.nameLabel), {
    target: { value: "Vet Plan" },
  });
  fireEvent.change(
    screen.getByLabelText(BILL_DIALOG_COPY.estimatedAmountLabel),
    {
      target: { value: "40" },
    },
  );
  fireEvent.change(screen.getByLabelText(BILL_DIALOG_COPY.nextDueLabel), {
    target: { value: todayCalendarDay() },
  });
  fireEvent.click(
    screen.getByRole("button", { name: BILL_DIALOG_COPY.createButton }),
  );
}

describe("AddBillDialog", () => {
  it("starts on the only Ledger", async () => {
    renderDialog([{ id: "home", name: "Home" }]);
    submit();
    await waitFor(() => {
      expect(mocks.addBill).toHaveBeenCalledExactlyOnceWith(
        "home",
        expect.objectContaining({ name: "Vet Plan", periodAmount: 40 }),
      );
    });
  });

  it("asks for the Ledger when there are several", () => {
    renderDialog();
    submit();
    expect(
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({ field: BILL_DIALOG_COPY.ledgerLabel }),
      ),
    ).toBeDefined();
    expect(mocks.addBill).not.toHaveBeenCalled();
  });

  it("adds the Bill to the chosen Ledger", async () => {
    renderDialog();
    chooseLedger("pets");
    submit();
    await waitFor(() => {
      expect(mocks.addBill.mock.lastCall?.[0]).toBe("pets");
    });
  });

  it("reads the free money of the chosen Ledger", () => {
    renderDialog();
    chooseLedger("pets");
    expect(mocks.goalsArgs).toHaveBeenLastCalledWith("uid-1", "pets");
  });

  it("closes once the Bill is added", async () => {
    const { onClose } = renderDialog();
    chooseLedger("pets");
    submit();
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
