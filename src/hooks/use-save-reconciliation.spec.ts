import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import {
  makeInvestmentsSummaryData,
  makeReconciliation,
  makeSaveReconciliationInput,
} from "@/lib/reconciliation/fixtures";
import * as investmentsService from "@/services/investments-summary";
import * as reconciliationsService from "@/services/reconciliations";
import { ReconciliationConflictError } from "@/services/reconciliations";

import { useInvestmentsSummary } from "./use-investments-summary";
import { useSaveReconciliation } from "./use-save-reconciliation";
import { savedReconciliationQueryKey } from "./use-saved-reconciliation";

const { Aggressive, Balanced } = Posture;

const variables = {
  input: makeSaveReconciliationInput(),
  replacesSavedAt: new Date("2026-09-30T08:00:00.000Z"),
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

function makeWrapper(queryClient: QueryClient) {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

describe("useSaveReconciliation", () => {
  it("saves the entries for the month", async () => {
    const spy = vi
      .spyOn(reconciliationsService, "saveReconciliation")
      .mockResolvedValue(makeReconciliation({ month: "2026-09" }));
    const { result } = renderHook(
      () => useSaveReconciliation("uid-1", "2026-09"),
      { wrapper: makeWrapper(makeQueryClient()) },
    );
    result.current.mutate(variables);
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        "2026-09",
        variables.input,
        variables.replacesSavedAt,
      );
    });
  });

  it("caches the saved reconciliation as the month's", async () => {
    const saved = makeReconciliation({ month: "2026-09" });
    vi.spyOn(reconciliationsService, "saveReconciliation").mockResolvedValue(
      saved,
    );
    const queryClient = makeQueryClient();
    const { result } = renderHook(
      () => useSaveReconciliation("uid-1", "2026-09"),
      { wrapper: makeWrapper(queryClient) },
    );
    result.current.mutate(variables);
    await waitFor(() => {
      expect(
        queryClient.getQueryData(
          savedReconciliationQueryKey("uid-1", "2026-09"),
        ),
      ).toEqual(saved);
    });
  });

  it("drops the Investments page's figures from before the save", async () => {
    vi.spyOn(reconciliationsService, "saveReconciliation").mockResolvedValue(
      makeReconciliation({ month: "2026-09" }),
    );
    const queryClient = makeQueryClient();
    const queryKey = ["investments-summary", "uid-1", "2026-09"];
    queryClient.setQueryData(queryKey, makeInvestmentsSummaryData());
    const { result } = renderHook(
      () => useSaveReconciliation("uid-1", "2026-09"),
      { wrapper: makeWrapper(queryClient) },
    );
    result.current.mutate(variables);
    await waitFor(() => {
      expect(queryClient.getQueryData(queryKey)).toBeUndefined();
    });
  });

  it("reloads the Investments page's figures when it is already open", async () => {
    vi.spyOn(reconciliationsService, "saveReconciliation").mockResolvedValue(
      makeReconciliation({ month: "2026-09" }),
    );
    const figures = vi
      .spyOn(investmentsService, "getInvestmentsSummary")
      .mockResolvedValue(makeInvestmentsSummaryData({ posture: Balanced }));
    const { result } = renderHook(
      () => ({
        page: useInvestmentsSummary("uid-1"),
        save: useSaveReconciliation("uid-1", "2026-09"),
      }),
      { wrapper: makeWrapper(makeQueryClient()) },
    );
    await waitFor(() => {
      expect(result.current.page.posture).toBe(Balanced);
    });
    figures.mockResolvedValue(
      makeInvestmentsSummaryData({ posture: Aggressive }),
    );
    result.current.save.mutate(variables);
    await waitFor(() => {
      expect(result.current.page.posture).toBe(Aggressive);
    });
  });

  it("cancels an in-flight fetch of the month before saving", async () => {
    vi.spyOn(reconciliationsService, "saveReconciliation").mockResolvedValue(
      makeReconciliation({ month: "2026-09" }),
    );
    const queryClient = makeQueryClient();
    const cancel = vi.spyOn(queryClient, "cancelQueries");
    const { result } = renderHook(
      () => useSaveReconciliation("uid-1", "2026-09"),
      { wrapper: makeWrapper(queryClient) },
    );
    result.current.mutate(variables);
    await waitFor(() => {
      expect(cancel).toHaveBeenCalledWith({
        queryKey: savedReconciliationQueryKey("uid-1", "2026-09"),
      });
    });
  });

  const failures: [string, Error, boolean][] = [
    [
      "loads the month again after a conflict",
      new ReconciliationConflictError("2026-09"),
      true,
    ],
    ["doesn't after another error", new Error("offline"), false],
  ];
  it.each(failures)("%s", async (_name, error, isInvalidated) => {
    vi.spyOn(reconciliationsService, "saveReconciliation").mockRejectedValue(
      error,
    );
    const queryClient = makeQueryClient();
    const queryKey = savedReconciliationQueryKey("uid-1", "2026-09");
    queryClient.setQueryData(queryKey, makeReconciliation());
    const { result } = renderHook(
      () => useSaveReconciliation("uid-1", "2026-09"),
      { wrapper: makeWrapper(queryClient) },
    );
    result.current.mutate(variables);
    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(
      isInvalidated,
    );
  });

  it("rejects without a user", async () => {
    const spy = vi.spyOn(reconciliationsService, "saveReconciliation");
    const { result } = renderHook(() => useSaveReconciliation("", "2026-09"), {
      wrapper: makeWrapper(makeQueryClient()),
    });
    result.current.mutate(variables);
    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(spy).not.toHaveBeenCalled();
  });
});
