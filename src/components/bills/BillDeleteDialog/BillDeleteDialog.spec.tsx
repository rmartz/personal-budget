import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BILL_DELETE_DIALOG_COPY,
  BillDeleteDialog,
} from "@/components/bills/BillDeleteDialog";

afterEach(cleanup);

function renderDialog() {
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <BillDeleteDialog open onConfirm={onConfirm} onOpenChange={onOpenChange} />,
  );
  return { onConfirm, onOpenChange };
}

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("BillDeleteDialog", () => {
  it("says what happens to the Bill's payments and money", () => {
    renderDialog();
    expect(screen.getByText(BILL_DELETE_DIALOG_COPY.description)).toBeDefined();
  });

  it("deletes on confirm", () => {
    const { onConfirm } = renderDialog();
    click(BILL_DELETE_DIALOG_COPY.confirmButton);
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("closes without deleting on cancel", () => {
    const { onConfirm, onOpenChange } = renderDialog();
    click(BILL_DELETE_DIALOG_COPY.cancelButton);
    expect(onOpenChange.mock.lastCall?.[0]).toBe(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
