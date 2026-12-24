import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PRIMARY_ACCOUNT_DIALOG_COPY as COPY,
  PrimaryAccountDialog,
  type PrimaryAccountDialogProps,
} from "@/components/accounts/PrimaryAccountDialog";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";

afterEach(cleanup);

const candidates: ReconciliationAccount[] = [
  {
    id: "pursue",
    name: "Pursue Checking",
    tier: ReconciliationAccountTier.ShortTerm,
  },
  {
    id: "thrift",
    name: "Thrift Checking",
    tier: ReconciliationAccountTier.ShortTerm,
  },
];

function renderDialog(props: Partial<PrimaryAccountDialogProps> = {}) {
  const onPrimaryAccountChange = vi.fn(() => Promise.resolve());
  const onClose = vi.fn();
  render(
    <PrimaryAccountDialog
      candidates={candidates}
      onClose={onClose}
      onPrimaryAccountChange={onPrimaryAccountChange}
      {...props}
    />,
  );
  return { onClose, onPrimaryAccountChange };
}

function radio(name: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("radio", { name });
}

describe("PrimaryAccountDialog", () => {
  it("offers each Everyday account", () => {
    renderDialog();
    expect(radio("Thrift Checking")).toBeDefined();
  });

  it("selects the pinned account", () => {
    renderDialog({ chosenAccountId: "thrift" });
    expect(radio("Thrift Checking").checked).toBe(true);
  });

  it("selects Let Reconcile pick when nothing is pinned", () => {
    renderDialog();
    expect(radio(COPY.letReconcilePick).checked).toBe(true);
  });

  it("selects Let Reconcile pick for a choice that is no longer offered", () => {
    renderDialog({ chosenAccountId: "gone" });
    expect(radio(COPY.letReconcilePick).checked).toBe(true);
  });

  it("saves the chosen account", () => {
    const { onPrimaryAccountChange } = renderDialog();
    fireEvent.click(radio("Thrift Checking"));
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect(onPrimaryAccountChange).toHaveBeenCalledWith("thrift");
  });

  it("hands the pick back to Reconcile", () => {
    const { onPrimaryAccountChange } = renderDialog({
      chosenAccountId: "thrift",
    });
    fireEvent.click(radio(COPY.letReconcilePick));
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect(onPrimaryAccountChange).toHaveBeenCalledWith(undefined);
  });

  it("closes once saved", async () => {
    const { onClose } = renderDialog();
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  it("stays open and says so when the save fails", async () => {
    renderDialog({
      onPrimaryAccountChange: () => Promise.reject(new Error("offline")),
    });
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      COPY.saveFailed,
    );
  });
});
