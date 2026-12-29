import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EDIT_TRANSACTION_DIALOG_COPY as COPY,
  EditTransactionDialog,
} from "@/components/ledger-transactions/EditTransactionDialog";

afterEach(cleanup);

function renderDialog(followsBillAmount: boolean) {
  render(
    <EditTransactionDialog
      open
      onOpenChange={vi.fn()}
      onSubmit={vi.fn().mockResolvedValue(undefined)}
      isSubmitting={false}
      initialDate="2027-01-15"
      initialAmount={60}
      initialDescription="Phone"
      followsBillAmount={followsBillAmount}
    />,
  );
}

function enterAmount(value: string) {
  fireEvent.change(screen.getByLabelText(COPY.amountLabel), {
    target: { value },
  });
}

describe("EditTransactionDialog — a Bill's payment (#1291)", () => {
  it("says the later payments follow a new amount", () => {
    renderDialog(true);
    enterAmount("72");
    expect(screen.getByText(COPY.billFollowsNote)).toBeDefined();
  });

  it("says nothing before the amount changes", () => {
    renderDialog(true);
    expect(screen.queryByText(COPY.billFollowsNote)).toBeNull();
  });

  it("says nothing on a blank amount", () => {
    renderDialog(true);
    enterAmount("");
    expect(screen.queryByText(COPY.billFollowsNote)).toBeNull();
  });

  it("says nothing when the later payments don't follow", () => {
    renderDialog(false);
    enterAmount("72");
    expect(screen.queryByText(COPY.billFollowsNote)).toBeNull();
  });
});
