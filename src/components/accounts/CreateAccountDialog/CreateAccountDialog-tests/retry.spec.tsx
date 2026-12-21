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
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { RequestRefusedError } from "@/lib/http/request-refused-error";

afterEach(cleanup);

const FIELD_LABELS = [
  CREATE_ACCOUNT_DIALOG_COPY.nameLabel,
  CREATE_ACCOUNT_DIALOG_COPY.typeLabel,
  CREATE_ACCOUNT_DIALOG_COPY.startingBalanceLabel,
  TARGET_FLOAT_FIELD_COPY.label,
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

describe("CreateAccountDialog after an add that may have been saved", () => {
  function failUnclearly() {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue(undefined);
    const onOpenChange = renderAndSubmit(onSubmit);
    return { onOpenChange, onSubmit };
  }

  it("says it couldn't tell whether the account was added", async () => {
    failUnclearly();
    expect(
      await screen.findByText(CREATE_ACCOUNT_DIALOG_COPY.unclearError),
    ).toBeDefined();
  });

  it.each(FIELD_LABELS)("locks the %s field", async (label) => {
    failUnclearly();
    await screen.findByText(CREATE_ACCOUNT_DIALOG_COPY.unclearError);
    expect(isDisabled(label)).toBe(true);
  });

  it("sends the same account again on Try again", async () => {
    const { onSubmit } = failUnclearly();
    await screen.findByText(CREATE_ACCOUNT_DIALOG_COPY.unclearError);
    fireEvent.click(
      screen.getByRole("button", {
        name: CREATE_ACCOUNT_DIALOG_COPY.retryButton,
      }),
    );
    await waitFor(() => {
      expect(onSubmit.mock.calls[1]).toEqual(onSubmit.mock.calls[0]);
    });
  });

  it("closes once Try again succeeds", async () => {
    const { onOpenChange } = failUnclearly();
    await screen.findByText(CREATE_ACCOUNT_DIALOG_COPY.unclearError);
    fireEvent.click(
      screen.getByRole("button", {
        name: CREATE_ACCOUNT_DIALOG_COPY.retryButton,
      }),
    );
    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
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
