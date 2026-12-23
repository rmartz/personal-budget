import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ACCOUNT_REFERENCES_NOTE_COPY } from "@/components/accounts/AccountReferencesNote";
import { CREATE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/copy";
import { EditAccountDialog } from "@/components/accounts/EditAccountDialog/EditAccountDialog";
import { EDIT_ACCOUNT_DIALOG_COPY } from "@/components/accounts/EditAccountDialog/EditAccountDialog.copy";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

afterEach(cleanup);

function changeType(tier: ReconciliationAccountTier) {
  fireEvent.change(
    screen.getByLabelText(CREATE_ACCOUNT_DIALOG_COPY.typeLabel),
    { target: { value: tier } },
  );
}

function makeAccount(
  overrides: Partial<ReconciliationAccount> = {},
): ReconciliationAccount {
  return {
    id: "account-1",
    name: "Pursue Checking",
    tier: ReconciliationAccountTier.ShortTerm,
    targetFloat: 2000,
    ...overrides,
  };
}

function renderContainer(
  overrides: Partial<Parameters<typeof EditAccountDialog>[0]> = {},
) {
  const onSave = vi.fn().mockResolvedValue(undefined);
  const onOpenChange = vi.fn();
  const props = {
    open: true,
    onOpenChange,
    account: makeAccount(),
    cards: [
      { id: "rewards", name: "Rewards Card", payingAccountId: "account-1" },
    ],
    expenses: [
      {
        id: "rent",
        name: "Rent",
        payingAccountId: "account-1",
        typicalAmount: 900,
      },
    ],
    onSubmit: onSave,
    ...overrides,
  };
  const result = render(<EditAccountDialog {...props} />);
  return { ...result, onSave, onOpenChange };
}

describe("EditAccountDialog — validation", () => {
  it("shows name required error and does not call onSubmit when name is empty", () => {
    const { onSave } = renderContainer();
    fireEvent.change(
      screen.getByLabelText(EDIT_ACCOUNT_DIALOG_COPY.nameLabel),
      { target: { value: "" } },
    );
    fireEvent.click(screen.getByText(EDIT_ACCOUNT_DIALOG_COPY.submitButton));
    expect(onSave).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({
          field: EDIT_ACCOUNT_DIALOG_COPY.nameLabel,
        }),
      ),
    ).toBeDefined();
  });

  it("refuses a minus sign in the reserve, so it can't be negative", () => {
    renderContainer({
      account: makeAccount({
        targetFloat: 900,
        tier: ReconciliationAccountTier.ShortTerm,
      }),
    });
    const input = screen.getByLabelText<HTMLInputElement>(
      optionalLabelText(TARGET_FLOAT_FIELD_COPY.label),
    );
    fireEvent.change(input, { target: { value: "-5" } });
    expect(input.value).toBe("900.00");
  });

  it("saves a cleared reserve as none", async () => {
    const { onSave } = renderContainer({
      account: makeAccount({
        targetFloat: 500,
        tier: ReconciliationAccountTier.ShortTerm,
      }),
    });
    fireEvent.change(
      screen.getByLabelText(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label)),
      {
        target: { value: "" },
      },
    );
    fireEvent.click(screen.getByText(EDIT_ACCOUNT_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        "account-1",
        expect.objectContaining({ targetFloat: undefined }),
      );
    });
  });
});

describe("EditAccountDialog — submit", () => {
  it("calls onSubmit with correct id and values on valid submit", async () => {
    const { onSave } = renderContainer({
      account: makeAccount({
        id: "account-42",
        name: "Savings",
        tier: ReconciliationAccountTier.ShortTerm,
        targetFloat: 1000,
      }),
    });
    fireEvent.change(
      screen.getByLabelText(EDIT_ACCOUNT_DIALOG_COPY.nameLabel),
      { target: { value: "Updated Savings" } },
    );
    fireEvent.change(
      screen.getByLabelText(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label)),
      {
        target: { value: "3000" },
      },
    );
    fireEvent.click(screen.getByText(EDIT_ACCOUNT_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("account-42", {
        name: "Updated Savings",
        targetFloat: 3000,
        tier: ReconciliationAccountTier.ShortTerm,
      });
    });
  });

  it("submits a new type with the same account id", async () => {
    const { onSave } = renderContainer({
      account: makeAccount({ id: "account-42", targetFloat: 1000 }),
    });
    changeType(ReconciliationAccountTier.Reserve);
    fireEvent.click(screen.getByText(EDIT_ACCOUNT_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("account-42", {
        name: "Pursue Checking",
        targetFloat: 1000,
        tier: ReconciliationAccountTier.Reserve,
      });
    });
  });

  it("shows submit error when onSubmit rejects", async () => {
    const { onSave } = renderContainer();
    onSave.mockRejectedValue(new Error("Network error"));
    fireEvent.click(screen.getByText(EDIT_ACCOUNT_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(
        screen.getByText(EDIT_ACCOUNT_DIALOG_COPY.submitError),
      ).toBeDefined();
    });
  });
});

describe("EditAccountDialog — form reset on close", () => {
  it("clears errors when the dialog is closed", () => {
    const { onOpenChange } = renderContainer();
    fireEvent.change(
      screen.getByLabelText(EDIT_ACCOUNT_DIALOG_COPY.nameLabel),
      { target: { value: "" } },
    );
    fireEvent.click(screen.getByText(EDIT_ACCOUNT_DIALOG_COPY.submitButton));
    expect(
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({
          field: EDIT_ACCOUNT_DIALOG_COPY.nameLabel,
        }),
      ),
    ).toBeDefined();
    fireEvent.click(screen.getByText(EDIT_ACCOUNT_DIALOG_COPY.cancelButton));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("EditAccountDialog — changing the type", () => {
  it("lists what an Everyday account pays when it leaves Everyday", () => {
    renderContainer();
    changeType(ReconciliationAccountTier.Reserve);
    expect(
      screen.getAllByRole("listitem").map(({ textContent }) => textContent),
    ).toEqual(["Rent", "Rewards Card"]);
  });

  it("lists nothing while the type stays", () => {
    renderContainer();
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("says what a change clears while the expenses load", () => {
    renderContainer({ expenses: undefined });
    changeType(ReconciliationAccountTier.LongTerm);
    expect(
      screen.getByText(ACCOUNT_REFERENCES_NOTE_COPY.tierChangeNotLoaded),
    ).toBeDefined();
  });
});
