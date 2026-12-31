import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { EditBillDialog } from "@/components/bills/EditBillDialog";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";

afterEach(cleanup);

describe("EditBillDialog", () => {
  it("starts from the stored Bill and saves what changed", async () => {
    const { bill, facts } = makeBillEntry();
    const onSubmit = vi.fn(() => Promise.resolve());
    render(
      <EditBillDialog
        accounts={[]}
        bill={bill}
        cards={[]}
        facts={facts}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
        open
      />,
    );
    expect(
      screen.getByLabelText<HTMLInputElement>(BILL_DIALOG_COPY.nameLabel).value,
    ).toBe("Car Insurance");
    fireEvent.change(screen.getByLabelText(BILL_DIALOG_COPY.amountLabel), {
      target: { value: "650" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: BILL_DIALOG_COPY.saveButton }),
    );
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ cadence: bill.cadence, periodAmount: 650 }),
      );
    });
  });
});
