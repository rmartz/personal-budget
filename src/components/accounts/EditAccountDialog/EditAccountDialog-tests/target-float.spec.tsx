import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CREATE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/copy";
import { EditAccountDialog } from "@/components/accounts/EditAccountDialog/EditAccountDialog";
import { EDIT_ACCOUNT_DIALOG_COPY } from "@/components/accounts/EditAccountDialog/EditAccountDialog.copy";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

afterEach(cleanup);

function renderDialog(tier: ReconciliationAccountTier, targetFloat?: number) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <EditAccountDialog
      account={{ id: "a1", name: "Everyday", targetFloat, tier }}
      cards={[]}
      expenses={[]}
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      open
    />,
  );
  return onSubmit;
}

function floatInput() {
  return screen.queryByLabelText<HTMLInputElement>(
    optionalLabelText(TARGET_FLOAT_FIELD_COPY.label),
  );
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function save() {
  fireEvent.click(
    screen.getByRole("button", { name: EDIT_ACCOUNT_DIALOG_COPY.submitButton }),
  );
}

describe("EditAccountDialog — reserve", () => {
  it.each([ShortTerm, LongTerm])(
    "shows a stored 0 on a %s account as the 0.00 placeholder, so typing replaces it",
    (tier) => {
      renderDialog(tier, 0);
      const input = floatInput();
      expect([input?.value, input?.placeholder]).toEqual(["", "0.00"]);
    },
  );

  it("saves 0", async () => {
    const onSubmit = renderDialog(ShortTerm, 900);
    fill(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label), "0");
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        "a1",
        expect.objectContaining({ targetFloat: 0 }),
      );
    });
  });

  it("clears the error once an invalid value is corrected", () => {
    renderDialog(LongTerm, 750);
    fill(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label), "-5");
    save();
    fill(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label), "5");
    expect(screen.queryByText(TARGET_FLOAT_FIELD_COPY.invalidError)).toBeNull();
  });

  it("shows the field, empty, on a long-term account without one", () => {
    renderDialog(LongTerm);
    expect(floatInput()?.value).toBe("");
  });

  it("saves a cleared long-term reserve as none", async () => {
    const onSubmit = renderDialog(LongTerm, 750);
    fill(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label), "");
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith("a1", {
        name: "Everyday",
        targetFloat: undefined,
        tier: LongTerm,
      });
    });
  });

  it("keeps the value in view when the type changes to long-term", () => {
    renderDialog(Reserve, 900);
    fill(CREATE_ACCOUNT_DIALOG_COPY.typeLabel, LongTerm);
    expect(floatInput()?.value).toBe("900.00");
  });

  it("shows the empty field when the type changes to Savings", () => {
    renderDialog(LongTerm);
    fill(CREATE_ACCOUNT_DIALOG_COPY.typeLabel, Reserve);
    expect(floatInput()?.value).toBe("");
  });
});
