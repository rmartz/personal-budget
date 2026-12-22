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
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

afterEach(cleanup);

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function clickButton(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function renderDialog(tier: ReconciliationAccountTier) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <CreateAccountDialog open onOpenChange={vi.fn()} onSubmit={onSubmit} />,
  );
  fill(CREATE_ACCOUNT_DIALOG_COPY.nameLabel, "Everyday");
  fill(CREATE_ACCOUNT_DIALOG_COPY.typeLabel, tier);
  return onSubmit;
}

describe("CreateAccountDialog — reserve", () => {
  it("accepts 0", async () => {
    const onSubmit = renderDialog(ShortTerm);
    fill(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label), "0");
    clickButton(CREATE_ACCOUNT_DIALOG_COPY.submitButton);
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
        name: "Everyday",
        targetFloat: 0,
        type: ShortTerm,
      });
    });
  });

  it.each([ShortTerm, Reserve, LongTerm])(
    "creates a %s account without one",
    async (tier) => {
      const onSubmit = renderDialog(tier);
      clickButton(CREATE_ACCOUNT_DIALOG_COPY.submitButton);
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
          name: "Everyday",
          targetFloat: undefined,
          type: tier,
        });
      });
    },
  );

  it("creates a long-term account with one", async () => {
    const onSubmit = renderDialog(LongTerm);
    fill(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label), "750");
    clickButton(CREATE_ACCOUNT_DIALOG_COPY.submitButton);
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ targetFloat: 750 }),
      );
    });
  });

  it("refuses an invalid value", () => {
    const onSubmit = renderDialog(ShortTerm);
    fill(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label), "abc");
    clickButton(CREATE_ACCOUNT_DIALOG_COPY.submitButton);
    expect(
      screen.getByText(TARGET_FLOAT_FIELD_COPY.invalidError),
    ).toBeDefined();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
