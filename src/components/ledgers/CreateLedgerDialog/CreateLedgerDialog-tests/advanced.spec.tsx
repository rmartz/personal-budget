import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CASH_CAP_FIELD_COPY } from "@/components/ledgers/CashCapField";
import { CREATE_LEDGER_DIALOG_COPY } from "@/components/ledgers/copy";
import { CreateLedgerDialog } from "@/components/ledgers/CreateLedgerDialog/CreateLedgerDialog";
import { LEDGER_ADVANCED_SECTION_COPY } from "@/components/ledgers/LedgerAdvancedSection";

afterEach(cleanup);

function renderDialog() {
  const onSubmit = vi.fn(() => Promise.resolve());
  render(
    <CreateLedgerDialog
      open={true}
      onSubmit={onSubmit}
      onClose={() => undefined}
      isSubmitting={false}
    />,
  );
  fireEvent.change(screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel), {
    target: { value: "Travel" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: LEDGER_ADVANCED_SECTION_COPY.title }),
  );
  return onSubmit;
}

function cashCapInput() {
  return screen.getByLabelText(new RegExp(`^${CASH_CAP_FIELD_COPY.label}`));
}

describe("CreateLedgerDialog — Advanced (#1104)", () => {
  it("sends the cash cap typed", async () => {
    const onSubmit = renderDialog();
    fireEvent.change(cashCapInput(), { target: { value: "5000" } });
    fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ name: "Travel", cashCap: 5000 });
    });
  });

  it("keeps a section with a value open", () => {
    renderDialog();
    fireEvent.change(cashCapInput(), { target: { value: "5000" } });
    fireEvent.click(
      screen.getByRole("button", { name: LEDGER_ADVANCED_SECTION_COPY.title }),
    );
    expect(cashCapInput()).toBeDefined();
  });
});
