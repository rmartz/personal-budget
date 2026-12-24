import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CREDIT_CARD_DIALOG_COPY as COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import {
  CreditCardDialogView,
  type CreditCardDialogViewProps,
} from "@/components/credit-cards/CreditCardDialog/CreditCardDialogView";

afterEach(cleanup);

function renderView(props: Partial<CreditCardDialogViewProps> = {}) {
  render(
    <CreditCardDialogView
      accounts={[]}
      dueDay={undefined}
      name="Rewards Card"
      nameError={undefined}
      onDueDayChange={() => undefined}
      onNameChange={() => undefined}
      onOpenChange={() => undefined}
      onPayingAccountChange={() => undefined}
      onReserveAccountChange={() => undefined}
      onSubmit={() => undefined}
      open
      payingAccountId={undefined}
      reserveAccountId={undefined}
      submitError={undefined}
      {...props}
    />,
  );
}

describe("CreditCardDialogView", () => {
  it("locks the name while saving", () => {
    renderView({ isSubmitting: true });
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.nameLabel).disabled,
    ).toBe(true);
  });

  it.each([COPY.submittingButton, COPY.cancelButton])(
    "disables the %s button while saving",
    (name) => {
      renderView({ isSubmitting: true });
      expect(
        screen.getByRole<HTMLButtonElement>("button", { name }).disabled,
      ).toBe(true);
    },
  );

  it.each([
    [false, COPY.addTitle],
    [true, COPY.editTitle],
  ])("with isEditing %s, is titled %s", (isEditing, title) => {
    renderView({ isEditing });
    expect(screen.getByRole("heading", { name: title })).toBeDefined();
  });

  describe("when it can only send the same card again", () => {
    it("locks the name", () => {
      renderView({ mustRetry: true });
      expect(
        screen.getByLabelText<HTMLInputElement>(COPY.nameLabel).disabled,
      ).toBe(true);
    });

    it("offers Try again", () => {
      renderView({ mustRetry: true });
      expect(
        screen.getByRole("button", { name: COPY.retryButton }),
      ).toBeDefined();
    });
  });
});
