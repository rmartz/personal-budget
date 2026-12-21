import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CreditCardDialog,
  type CreditCardDialogProps,
} from "@/components/credit-cards/CreditCardDialog";
import { CREDIT_CARD_DIALOG_COPY as COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { RequestRefusedError } from "@/lib/http/request-refused-error";

afterEach(cleanup);

function renderDialog(props: Partial<CreditCardDialogProps> = {}) {
  const onOpenChange = vi.fn();
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <CreditCardDialog
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      open
      {...props}
    />,
  );
  return { onOpenChange, onSubmit };
}

function enterName(name: string) {
  fireEvent.change(screen.getByLabelText(COPY.nameLabel), {
    target: { value: name },
  });
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
}

describe("CreditCardDialog", () => {
  it("submits the trimmed name", async () => {
    const { onSubmit } = renderDialog();
    enterName("  Rewards Card ");
    submit();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
        name: "Rewards Card",
      });
    });
  });

  it("closes after saving", async () => {
    const { onOpenChange } = renderDialog();
    enterName("Rewards Card");
    submit();
    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    });
  });

  it("starts from the name of the card being edited", () => {
    renderDialog({ card: { id: "rewards", name: "Rewards Card" } });
    expect(screen.getByLabelText<HTMLInputElement>(COPY.nameLabel).value).toBe(
      "Rewards Card",
    );
  });

  it("asks for a name when it is blank", () => {
    renderDialog();
    enterName("   ");
    submit();
    expect(screen.getByRole("alert").textContent).toBe(COPY.nameRequiredError);
  });

  it("does not submit a blank name", () => {
    const { onSubmit } = renderDialog();
    submit();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows an error when saving fails", async () => {
    renderDialog({
      onSubmit: vi
        .fn()
        .mockRejectedValue(new RequestRefusedError(400, "refused")),
    });
    enterName("Rewards Card");
    submit();
    expect((await screen.findByRole("alert")).textContent).toBe(
      COPY.submitError,
    );
  });

  it("ignores submitting and closing while it saves", () => {
    const onSubmit = vi.fn().mockReturnValue(new Promise(() => undefined));
    const { onOpenChange } = renderDialog({ onSubmit });
    enterName("Rewards Card");
    submit();
    fireEvent.submit(document.querySelector("form")!);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("drops the typed name when cancelled", () => {
    renderDialog({ card: { id: "rewards", name: "Rewards Card" } });
    enterName("Travel Card");
    fireEvent.click(screen.getByRole("button", { name: COPY.cancelButton }));
    expect(screen.getByLabelText<HTMLInputElement>(COPY.nameLabel).value).toBe(
      "Rewards Card",
    );
  });

  describe("after an add that may have been saved", () => {
    async function failUnclearly() {
      const { onSubmit } = renderDialog();
      onSubmit.mockRejectedValueOnce(new TypeError("Failed to fetch"));
      enterName("Rewards Card");
      submit();
      await screen.findByText(COPY.unclearAddError);
      return onSubmit;
    }

    it("locks the name", async () => {
      await failUnclearly();
      expect(
        screen.getByLabelText<HTMLInputElement>(COPY.nameLabel).disabled,
      ).toBe(true);
    });

    it("sends the same card again on Try again", async () => {
      const onSubmit = await failUnclearly();
      fireEvent.click(screen.getByRole("button", { name: COPY.retryButton }));
      await waitFor(() => {
        expect(onSubmit).toHaveBeenLastCalledWith({ name: "Rewards Card" });
      });
    });

    it("unlocks the name once closed", async () => {
      await failUnclearly();
      fireEvent.click(screen.getByRole("button", { name: COPY.cancelButton }));
      expect(
        screen.getByLabelText<HTMLInputElement>(COPY.nameLabel).disabled,
      ).toBe(false);
    });
  });

  it("keeps the name editable after a refusal", async () => {
    const { onSubmit } = renderDialog();
    onSubmit.mockRejectedValueOnce(new RequestRefusedError(400, "refused"));
    enterName("Rewards Card");
    submit();
    await screen.findByText(COPY.submitError);
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.nameLabel).disabled,
    ).toBe(false);
  });

  it("keeps the name editable after an edit fails", async () => {
    const { onSubmit } = renderDialog({
      card: { id: "rewards", name: "Rewards" },
    });
    onSubmit.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    submit();
    await screen.findByText(COPY.submitError);
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.nameLabel).disabled,
    ).toBe(false);
  });
});
