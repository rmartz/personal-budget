import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_LEDGER_FIELD_COPY as COPY } from "@/components/savings-goals/copy";
import { GoalLedgerField } from "@/components/savings-goals/GoalLedgerField";

afterEach(cleanup);

const LEDGERS = [
  { cashCap: undefined, id: "ledger-1", name: "Emergency Fund" },
  { cashCap: undefined, id: "ledger-2", name: "Travel" },
];

function select(): HTMLSelectElement {
  return screen.getByLabelText<HTMLSelectElement>(COPY.label);
}

describe("GoalLedgerField", () => {
  it("reports the ledger picked", () => {
    const onChange = vi.fn();
    render(
      <GoalLedgerField
        ledgers={LEDGERS}
        currentLedgerId="ledger-1"
        value="ledger-1"
        onChange={onChange}
      />,
    );
    fireEvent.change(select(), { target: { value: "ledger-2" } });
    expect(onChange).toHaveBeenCalledWith("ledger-2");
  });

  it("warns about the move once another ledger is picked", () => {
    render(
      <GoalLedgerField
        ledgers={LEDGERS}
        currentLedgerId="ledger-1"
        value="ledger-2"
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByText(COPY.moveWarning)).toBeDefined();
  });

  it("says nothing about moving while the goal's own ledger is picked", () => {
    render(
      <GoalLedgerField
        ledgers={LEDGERS}
        currentLedgerId="ledger-1"
        value="ledger-1"
        onChange={vi.fn()}
      />,
    );
    expect(screen.queryByText(COPY.moveWarning)).toBeNull();
  });

  it("can't be changed when locked", () => {
    render(
      <GoalLedgerField
        ledgers={LEDGERS}
        currentLedgerId="ledger-1"
        value="ledger-1"
        lock="purchases"
        onChange={vi.fn()}
      />,
    );
    expect(select().disabled).toBe(true);
  });

  it("says why it is locked", () => {
    render(
      <GoalLedgerField
        ledgers={LEDGERS}
        currentLedgerId="ledger-1"
        value="ledger-1"
        lock="purchases"
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByText(COPY.lockedHint.purchases)).toBeDefined();
  });

  it("says when a record in the ledger can't be read", () => {
    render(
      <GoalLedgerField
        ledgers={LEDGERS}
        currentLedgerId="ledger-1"
        value="ledger-1"
        lock="unreadable-ledger"
        onChange={vi.fn()}
      />,
    );
    expect(
      screen.getByText(COPY.lockedHint["unreadable-ledger"]),
    ).toBeDefined();
  });
});
