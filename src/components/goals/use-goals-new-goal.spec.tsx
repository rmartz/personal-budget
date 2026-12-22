import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useGoalsNewGoal } from "@/components/goals/use-goals-new-goal";
import type { Ledger } from "@/lib/types";

const funded = vi.hoisted(() => ({
  available: undefined as number | undefined,
  ledgerIds: [] as string[],
}));

vi.mock("@/hooks/use-funded-savings-goals", () => ({
  useFundedSavingsGoals: (_uid: string, ledgerId: string) => {
    funded.ledgerIds.push(ledgerId);
    return { available: funded.available, records: [], transactions: [] };
  },
}));

const services = vi.hoisted(() => ({ createNewGoal: vi.fn() }));
vi.mock("@/services/savings-goals", () => services);

afterEach(cleanup);
beforeEach(() => {
  funded.available = undefined;
  funded.ledgerIds = [];
  services.createNewGoal.mockReset();
  services.createNewGoal.mockResolvedValue(undefined);
});

function makeLedger(id: string, cashCap?: number): Ledger {
  return {
    id,
    name: id,
    cashCap,
    cashBalance: 0,
    investmentBalance: 0,
    goalsCount: 0,
  };
}

const LEDGERS = [makeLedger("general"), makeLedger("cars", 1000)];

function renderNewGoal(ledgers = LEDGERS, ledgerFilter?: string) {
  return renderHook(() => useGoalsNewGoal("uid-1", ledgers, ledgerFilter))
    .result;
}

function open(result: ReturnType<typeof renderNewGoal>) {
  act(() => {
    result.current.openDialog?.();
  });
}

describe("useGoalsNewGoal", () => {
  it("offers no Add goal before there is a ledger", () => {
    expect(renderNewGoal([]).current.openDialog).toBeUndefined();
  });

  it("starts on the first ledger", () => {
    const result = renderNewGoal();
    open(result);
    expect(result.current.dialogProps.ledgerPicker?.ledgerId).toBe("general");
  });

  it("starts on the ledger the page is filtered to", () => {
    const result = renderNewGoal(LEDGERS, "cars");
    open(result);
    expect(result.current.dialogProps.ledgerPicker?.ledgerId).toBe("cars");
  });

  it("gives the picked ledger's name and cash cap", () => {
    const result = renderNewGoal();
    open(result);
    act(() => {
      result.current.dialogProps.ledgerPicker?.onLedgerChange("cars");
    });
    expect(result.current.dialogProps.ledger).toEqual({
      cashCap: 1000,
      name: "cars",
    });
  });

  it("reads the ledger it will start on before the dialog opens", () => {
    renderNewGoal(LEDGERS, "cars");
    expect(funded.ledgerIds.at(-1)).toBe("cars");
  });

  it("reads the picked ledger's free money once it is open", () => {
    const result = renderNewGoal();
    open(result);
    act(() => {
      result.current.dialogProps.ledgerPicker?.onLedgerChange("cars");
    });
    expect(funded.ledgerIds.at(-1)).toBe("cars");
  });

  it("offers no Already saved while the ledger's money is unknown", () => {
    const result = renderNewGoal();
    open(result);
    expect(result.current.dialogProps.freeMoney).toBeUndefined();
  });

  it("creates the goal in the picked ledger", async () => {
    const result = renderNewGoal();
    open(result);
    act(() => {
      result.current.dialogProps.ledgerPicker?.onLedgerChange("cars");
    });
    await result.current.dialogProps.onSubmit("Tyres", 600, 150);
    expect(services.createNewGoal).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "cars",
      "Tyres",
      600,
      150,
    );
  });

  it("asks for no ledger when there is only one", () => {
    const result = renderNewGoal([makeLedger("solo")]);
    open(result);
    expect(result.current.dialogProps.ledgerPicker).toBeUndefined();
  });

  it("creates the goal in the only ledger", async () => {
    const result = renderNewGoal([makeLedger("solo", 500)]);
    open(result);
    await result.current.dialogProps.onSubmit("Tyres", 600, 150);
    expect(services.createNewGoal).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "solo",
      "Tyres",
      600,
      150,
    );
  });
});
