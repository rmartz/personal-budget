import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import {
  HOLDING_SETTLEMENT_FIELD_COPY as COPY,
  HoldingSettlementField,
} from "@/components/investments/HoldingSettlementField";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

afterEach(cleanup);

const accounts = [
  { id: "mm", name: "Money Market", tier: ReconciliationAccountTier.LongTerm },
  {
    id: "thrift",
    name: "Thrift Checking",
    tier: ReconciliationAccountTier.ShortTerm,
  },
];

function renderField(
  props: Partial<Parameters<typeof HoldingSettlementField>[0]> = {},
) {
  const onSettlementAccountChange = vi.fn();
  render(
    <HoldingSettlementField
      accounts={accounts}
      onSettlementAccountChange={onSettlementAccountChange}
      settlementAccountId={undefined}
      {...props}
    />,
  );
  return { onSettlementAccountChange };
}

describe("HoldingSettlementField", () => {
  it("groups the cash accounts by type, Everyday first", () => {
    renderField();
    const groups = [...document.querySelectorAll("optgroup")].map(
      (g) => g.label,
    );
    expect(groups).toEqual([
      ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.ShortTerm],
      ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.LongTerm],
    ]);
  });

  it("lists a type's accounts oldest first, not by name", () => {
    // Push-key ids sort by when the account was added.
    renderField({
      accounts: [
        {
          id: "-OB",
          name: "Alley Checking",
          tier: ReconciliationAccountTier.ShortTerm,
        },
        {
          id: "-OA",
          name: "Zephyr Checking",
          tier: ReconciliationAccountTier.ShortTerm,
        },
      ],
    });
    const names = [...document.querySelectorAll("optgroup option")].map(
      (o) => o.textContent,
    );
    expect(names).toEqual(["Zephyr Checking", "Alley Checking"]);
  });

  it("reports the chosen account", () => {
    const { onSettlementAccountChange } = renderField();
    fireEvent.change(screen.getByLabelText(new RegExp(COPY.label)), {
      target: { value: "thrift" },
    });
    expect(onSettlementAccountChange).toHaveBeenCalledWith("thrift");
  });

  it("reports no account for the one Reconcile chooses", () => {
    const { onSettlementAccountChange } = renderField({
      settlementAccountId: "thrift",
    });
    fireEvent.change(screen.getByLabelText(new RegExp(COPY.label)), {
      target: { value: "" },
    });
    expect(onSettlementAccountChange).toHaveBeenCalledWith(undefined);
  });

  it("says the accounts haven't loaded instead of offering a choice", () => {
    renderField({ accounts: undefined });
    expect(screen.getByRole("status").textContent).toBe(COPY.notLoaded);
  });
});
