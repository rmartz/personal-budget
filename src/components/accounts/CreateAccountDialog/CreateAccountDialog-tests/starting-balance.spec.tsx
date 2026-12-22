import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CREATE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/copy";
import { CreateAccountDialog } from "@/components/accounts/CreateAccountDialog";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";

afterEach(cleanup);

function balanceInput() {
  return screen.getByLabelText<HTMLInputElement>(
    optionalLabelText(CREATE_ACCOUNT_DIALOG_COPY.startingBalanceLabel),
  );
}

function fill(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
}

function submitWith(startingBalance: string, onSubmit = vi.fn()) {
  render(
    <CreateAccountDialog open onOpenChange={vi.fn()} onSubmit={onSubmit} />,
  );
  fill(screen.getByLabelText(CREATE_ACCOUNT_DIALOG_COPY.nameLabel), "Everyday");
  fill(
    screen.getByLabelText(CREATE_ACCOUNT_DIALOG_COPY.typeLabel),
    ReconciliationAccountTier.LongTerm,
  );
  fill(balanceInput(), startingBalance);
  fireEvent.click(
    screen.getByRole("button", {
      name: CREATE_ACCOUNT_DIALOG_COPY.submitButton,
    }),
  );
  return onSubmit;
}

describe("CreateAccountDialog — starting balance", () => {
  it.each([
    ["an amount", "1,250.50", 1250.5],
    ["0", "0", 0],
    ["an overdrawn balance", "-40", -40],
    ["nothing when left empty", "", undefined],
  ])("submits %s", async (_name, typed, startingBalance) => {
    const onSubmit = submitWith(typed);
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
        name: "Everyday",
        startingBalance,
        targetFloat: undefined,
        type: ReconciliationAccountTier.LongTerm,
      });
    });
  });

  it("clears the amount once the account is added", async () => {
    submitWith("1250");
    await waitFor(() => {
      expect(balanceInput().value).toBe("");
    });
  });

  it("says why a balance for a month that has ended is refused", async () => {
    submitWith(
      "1250",
      vi.fn().mockRejectedValue(new MonthClosedError("2026-11")),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      CREATE_ACCOUNT_DIALOG_COPY.monthClosedError,
    );
  });
});
