import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PRIMARY_ACCOUNT_FIELD_COPY as COPY,
  PrimaryAccountField,
  type PrimaryAccountFieldProps,
} from "@/components/accounts/PrimaryAccountField";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";

afterEach(cleanup);

const accounts: ReconciliationAccount[] = [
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
  {
    id: "savings",
    name: "Alley Savings",
    tier: ReconciliationAccountTier.Reserve,
  },
];

function renderField(props: Partial<PrimaryAccountFieldProps> = {}) {
  const onPrimaryAccountChange = vi.fn(() => Promise.resolve());
  render(
    <PrimaryAccountField
      accounts={accounts}
      onPrimaryAccountChange={onPrimaryAccountChange}
      {...props}
    />,
  );
  return {
    onPrimaryAccountChange,
    select: screen.getByLabelText<HTMLSelectElement>(COPY.label),
  };
}

describe("PrimaryAccountField", () => {
  it("offers only the Everyday accounts beside letting Reconcile pick", () => {
    const { select } = renderField();
    expect([...select.options].map((o) => o.text)).toEqual([
      COPY.letReconcilePick,
      "Pursue Checking",
      "Thrift Checking",
    ]);
  });

  it("shows the chosen account", () => {
    const { select } = renderField({ chosenAccountId: "thrift" });
    expect(select.value).toBe("thrift");
  });

  it("lets Reconcile pick when the choice is no longer an Everyday account", () => {
    const { select } = renderField({ chosenAccountId: "savings" });
    expect(select.value).toBe("");
  });

  it("saves a chosen account", () => {
    const { onPrimaryAccountChange, select } = renderField();
    fireEvent.change(select, { target: { value: "pursue" } });
    expect(onPrimaryAccountChange).toHaveBeenCalledExactlyOnceWith("pursue");
  });

  it("clears the choice to let Reconcile pick", () => {
    const { onPrimaryAccountChange, select } = renderField({
      chosenAccountId: "pursue",
    });
    fireEvent.change(select, { target: { value: "" } });
    expect(onPrimaryAccountChange).toHaveBeenCalledExactlyOnceWith(undefined);
  });

  it("says when the choice couldn't be saved", async () => {
    const { select } = renderField({
      onPrimaryAccountChange: () => Promise.reject(new Error("offline")),
    });
    fireEvent.change(select, { target: { value: "pursue" } });
    expect((await screen.findByRole("alert")).textContent).toBe(
      COPY.saveFailed,
    );
  });
});
