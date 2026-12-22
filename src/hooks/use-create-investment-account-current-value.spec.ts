import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCreateInvestmentAccount } from "@/hooks/use-create-investment-account";
import { makeInvestmentAccount } from "@/lib/reconciliation/fixtures";
import { HoldingValueSaveError } from "@/lib/reconciliation/holding-value-save-error";

const services = vi.hoisted(() => ({
  createInvestmentAccount: vi.fn(),
  patchReconciliation: vi.fn(),
}));

vi.mock("@/services/investment-accounts", () => ({
  createInvestmentAccount: services.createInvestmentAccount,
}));
vi.mock("@/services/reconciliations", () => ({
  patchReconciliation: services.patchReconciliation,
}));

const HOLDING = makeInvestmentAccount({
  createdMonth: "2026-12",
  id: "acct-new",
  name: "Roth IRA",
  targetPercent: 25,
});
const INPUT = { name: "Roth IRA", targetPercent: 25 };

function renderCreate() {
  const queryClient = new QueryClient();
  return renderHook(() => useCreateInvestmentAccount("uid-1"), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: queryClient }, children),
  }).result;
}

beforeEach(() => {
  services.createInvestmentAccount.mockResolvedValue(HOLDING);
  services.patchReconciliation.mockResolvedValue(new Date());
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("useCreateInvestmentAccount current value", () => {
  it("enters the value as the holding's balance for its month", async () => {
    const result = renderCreate();
    await act(async () => {
      await result.current.createOne(INPUT, 6400);
    });
    expect(services.patchReconciliation).toHaveBeenCalledExactlyOnceWith(
      "2026-12",
      { holdingBalances: { "acct-new": 6400 } },
    );
  });

  it("writes no balance when the value is left blank", async () => {
    const result = renderCreate();
    await act(async () => {
      await result.current.createOne(INPUT);
    });
    expect(services.patchReconciliation).not.toHaveBeenCalled();
  });

  it("says the holding was added when only its value failed", async () => {
    services.patchReconciliation.mockRejectedValue(new Error("offline"));
    const result = renderCreate();
    await expect(
      act(async () => {
        await result.current.createOne(INPUT, 6400);
      }),
    ).rejects.toBeInstanceOf(HoldingValueSaveError);
  });

  it("doesn't add the holding again when saving its value is retried", async () => {
    services.patchReconciliation.mockRejectedValueOnce(new Error("offline"));
    const result = renderCreate();
    await act(async () => {
      await result.current.createOne(INPUT, 6400).catch(() => undefined);
    });
    await act(async () => {
      await result.current.createOne(INPUT, 6400);
    });
    expect(services.createInvestmentAccount).toHaveBeenCalledOnce();
  });

  it("adds a new holding after the dialog closes", async () => {
    services.patchReconciliation.mockRejectedValueOnce(new Error("offline"));
    const result = renderCreate();
    await act(async () => {
      await result.current.createOne(INPUT, 6400).catch(() => undefined);
    });
    act(() => {
      result.current.close();
    });
    await act(async () => {
      await result.current.createOne(INPUT);
    });
    expect(services.createInvestmentAccount).toHaveBeenCalledTimes(2);
  });
});
