import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HoldingValueDialog } from "@/components/investments/HoldingValueDialog/HoldingValueDialog";
import { HOLDING_VALUE_DIALOG_COPY as COPY } from "@/components/investments/HoldingValueDialog/HoldingValueDialog.copy";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

afterEach(cleanup);

function renderDialog(
  onSubmit: (date: string, value: number) => Promise<unknown> = () =>
    Promise.resolve(),
) {
  const onClose = vi.fn();
  render(
    <HoldingValueDialog
      holdingName="US Stocks"
      onClose={onClose}
      onSubmit={onSubmit}
      today="2026-12-22"
    />,
  );
  return { onClose };
}

function enterValue(value: string) {
  const input = screen.getByLabelText(COPY.valueLabel);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

describe("HoldingValueDialog", () => {
  it("starts on today", () => {
    renderDialog();
    expect(screen.getByLabelText<HTMLInputElement>(COPY.dateLabel).value).toBe(
      "2026-12-22",
    );
  });

  it("saves the value on the chosen day", async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderDialog(onSubmit);
    fireEvent.change(screen.getByLabelText(COPY.dateLabel), {
      target: { value: "2026-12-05" },
    });
    enterValue("12345.67");
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith("2026-12-05", 12345.67);
    });
  });

  it("asks for a value before saving", () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderDialog(onSubmit);
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect(
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({ field: COPY.valueLabel }),
      ),
    ).toBeDefined();
  });

  it("refuses a day after today", () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderDialog(onSubmit);
    fireEvent.change(screen.getByLabelText(COPY.dateLabel), {
      target: { value: "2026-12-23" },
    });
    enterValue("100");
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect(screen.getByText(COPY.futureDateError)).toBeDefined();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("stays open and says so when saving fails", async () => {
    const { onClose } = renderDialog(() =>
      Promise.reject(new Error("offline")),
    );
    enterValue("100");
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect(await screen.findByText(COPY.submitError)).toBeDefined();
    expect(onClose).not.toHaveBeenCalled();
  });
});
