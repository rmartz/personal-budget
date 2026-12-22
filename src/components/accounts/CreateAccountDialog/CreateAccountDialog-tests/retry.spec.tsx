import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CREATE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/copy";
import { CreateAccountDialog } from "@/components/accounts/CreateAccountDialog";
import { CreateAccountDialogView } from "@/components/accounts/CreateAccountDialog/CreateAccountDialogView";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { RequestRefusedError } from "@/lib/http/request-refused-error";

afterEach(cleanup);

const FIELD_LABELS = [
  CREATE_ACCOUNT_DIALOG_COPY.nameLabel,
  CREATE_ACCOUNT_DIALOG_COPY.typeLabel,
  optionalLabelText(CREATE_ACCOUNT_DIALOG_COPY.startingBalanceLabel),
  optionalLabelText(TARGET_FLOAT_FIELD_COPY.label),
];

function renderAndSubmit(onSubmit: () => Promise<unknown>) {
  const onOpenChange = vi.fn();
  render(
    <CreateAccountDialog
      open={true}
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
    />,
  );
  fireEvent.change(
    screen.getByLabelText(CREATE_ACCOUNT_DIALOG_COPY.nameLabel),
    { target: { value: "Checking" } },
  );
  fireEvent.change(
    screen.getByLabelText(CREATE_ACCOUNT_DIALOG_COPY.typeLabel),
    { target: { value: ReconciliationAccountTier.ShortTerm } },
  );
  fireEvent.submit(document.querySelector("form")!);
  return onOpenChange;
}

function isDisabled(label: string): boolean {
  return screen.getByLabelText<HTMLInputElement | HTMLSelectElement>(label)
    .disabled;
}

describe("CreateAccountDialog when an add may have been saved", () => {
  function renderMustRetry() {
    render(
      <CreateAccountDialog
        open={true}
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
        mustRetry
      />,
    );
  }

  it("says it couldn't confirm the account was added", () => {
    renderMustRetry();
    expect(
      screen.getByText(CREATE_ACCOUNT_DIALOG_COPY.unclearError),
    ).toBeDefined();
  });

  it.each(FIELD_LABELS)("locks the %s field", (label) => {
    renderMustRetry();
    expect(isDisabled(label)).toBe(true);
  });

  it("offers Try again", () => {
    renderMustRetry();
    expect(
      screen.getByRole("button", {
        name: CREATE_ACCOUNT_DIALOG_COPY.retryButton,
      }),
    ).toBeDefined();
  });
});

describe("CreateAccountDialog after a refused add", () => {
  it.each(FIELD_LABELS)("keeps the %s field editable", async (label) => {
    renderAndSubmit(
      vi.fn().mockRejectedValue(new RequestRefusedError(400, "refused")),
    );
    await screen.findByText(CREATE_ACCOUNT_DIALOG_COPY.submitError);
    expect(isDisabled(label)).toBe(false);
  });
});

describe("CreateAccountDialogView while an add is being sent", () => {
  it.each(FIELD_LABELS)("locks the %s field", (label) => {
    render(
      <CreateAccountDialogView
        open={true}
        onOpenChange={vi.fn()}
        name="Checking"
        onNameChange={vi.fn()}
        accountType={ReconciliationAccountTier.ShortTerm}
        onAccountTypeChange={vi.fn()}
        targetFloat=""
        onTargetFloatChange={vi.fn()}
        startingBalance={undefined}
        onStartingBalanceChange={vi.fn()}
        nameError={undefined}
        accountTypeError={undefined}
        targetFloatError={undefined}
        submitError={undefined}
        onSubmit={vi.fn()}
        isSubmitting
      />,
    );
    expect(isDisabled(label)).toBe(true);
  });
});
