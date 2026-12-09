import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useLiveBackedQuery } from "./use-live-backed-query";

interface LiveState {
  data: string[] | undefined;
  error: Error | undefined;
  isLoading: boolean;
}

const mockLive = vi.fn<() => LiveState>();

vi.mock("./use-realtime-subscription", () => ({
  useRealtimeSubscription: () => mockLive(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function makeWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client }, children);
  };
}

function renderQuery(load: () => Promise<string[]>, path = "users/u/items") {
  // The hook retries once; no delay keeps the error specs fast.
  const client = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  });
  const queryKey = ["items", path];
  const rendered = renderHook(
    () => useLiveBackedQuery({ load, parse: () => [], path, queryKey }),
    { wrapper: makeWrapper(client) },
  );
  return { ...rendered, client, queryKey };
}

const pendingLive: LiveState = {
  data: undefined,
  error: undefined,
  isLoading: true,
};

describe("useLiveBackedQuery", () => {
  it("returns the static data while the live subscription is pending", async () => {
    mockLive.mockReturnValue(pendingLive);
    const { result } = renderQuery(() => Promise.resolve(["static"]));
    await waitFor(() => {
      expect(result.current.data).toEqual(["static"]);
    });
  });

  it("replaces the static data when the live data arrives", async () => {
    mockLive.mockReturnValue(pendingLive);
    const { rerender, result } = renderQuery(() => Promise.resolve(["static"]));
    await waitFor(() => {
      expect(result.current.data).toEqual(["static"]);
    });
    mockLive.mockReturnValue({
      data: ["live"],
      error: undefined,
      isLoading: false,
    });
    rerender();
    expect(result.current.data).toEqual(["live"]);
  });

  it("writes the live data into the query cache", async () => {
    mockLive.mockReturnValue({
      data: ["live"],
      error: undefined,
      isLoading: false,
    });
    const { client, queryKey } = renderQuery(() => Promise.resolve(["static"]));
    await waitFor(() => {
      expect(client.getQueryData(queryKey)).toEqual(["live"]);
    });
  });

  it("keeps the live value when a static load in flight resolves later", async () => {
    let resolveLoad: (value: string[]) => void = () => undefined;
    mockLive.mockReturnValue(pendingLive);
    const { client, queryKey, rerender } = renderQuery(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        }),
    );
    mockLive.mockReturnValue({
      data: ["live"],
      error: undefined,
      isLoading: false,
    });
    rerender();
    await waitFor(() => {
      expect(client.getQueryData(queryKey)).toEqual(["live"]);
    });
    resolveLoad(["static"]);
    // Let any static response that was not cancelled settle into the cache.
    await new Promise((resolve) => setTimeout(resolve, 0));
    await waitFor(() => {
      expect(client.getQueryState(queryKey)?.fetchStatus).toBe("idle");
    });
    expect(client.getQueryData(queryKey)).toEqual(["live"]);
  });

  it("refetches the static data once the live layer fails", async () => {
    const load = vi
      .fn<() => Promise<string[]>>()
      .mockResolvedValueOnce(["static"])
      .mockResolvedValue(["fresh"]);
    mockLive.mockReturnValue(pendingLive);
    const { client, queryKey, rerender, result } = renderQuery(load);
    await waitFor(() => {
      expect(result.current.data).toEqual(["static"]);
    });
    mockLive.mockReturnValue({
      data: ["live"],
      error: undefined,
      isLoading: false,
    });
    rerender();
    mockLive.mockReturnValue({
      data: ["live"],
      error: new Error("permission denied"),
      isLoading: false,
    });
    rerender();
    // What a window focus or reconnect does: refetch the queries that are stale.
    await client.refetchQueries({ queryKey, stale: true });
    await waitFor(() => {
      expect(result.current.data).toEqual(["fresh"]);
    });
  });

  it("does not refetch the static data while the live layer is healthy", async () => {
    const load = vi.fn(() => Promise.resolve(["static"]));
    mockLive.mockReturnValue(pendingLive);
    const { client, queryKey, rerender, result } = renderQuery(load);
    await waitFor(() => {
      expect(result.current.data).toEqual(["static"]);
    });
    mockLive.mockReturnValue({
      data: ["live"],
      error: undefined,
      isLoading: false,
    });
    rerender();
    await client.refetchQueries({ queryKey, stale: true });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keeps an empty live result over the static data", async () => {
    mockLive.mockReturnValue({ data: [], error: undefined, isLoading: false });
    const { result } = renderQuery(() => Promise.resolve(["static"]));
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.data).toEqual([]);
  });

  it("is loading while neither source has data", () => {
    mockLive.mockReturnValue(pendingLive);
    const { result } = renderQuery(() => new Promise(() => undefined));
    expect(result.current.isLoading).toBe(true);
  });

  it("hides a live error while the static data is available", async () => {
    mockLive.mockReturnValue({
      data: undefined,
      error: new Error("permission denied"),
      isLoading: false,
    });
    const { result } = renderQuery(() => Promise.resolve(["static"]));
    await waitFor(() => {
      expect(result.current.data).toEqual(["static"]);
    });
    expect(result.current.error).toBeUndefined();
  });

  it("holds back an error while the other source is still loading", async () => {
    mockLive.mockReturnValue(pendingLive);
    const { client, queryKey, result } = renderQuery(() =>
      Promise.reject(new Error("request failed")),
    );
    await waitFor(() => {
      expect(client.getQueryState(queryKey)?.status).toBe("error");
    });
    expect(result.current.error).toBeUndefined();
  });

  it("hides a static load error while the live data is available", async () => {
    mockLive.mockReturnValue({
      data: ["live"],
      error: undefined,
      isLoading: false,
    });
    const { client, queryKey, result } = renderQuery(() =>
      Promise.reject(new Error("request failed")),
    );
    await waitFor(() => {
      expect(client.getQueryData(queryKey)).toEqual(["live"]);
    });
    expect(result.current.error).toBeUndefined();
  });

  it("reports an error when neither source has data", async () => {
    const error = new Error("permission denied");
    mockLive.mockReturnValue({ data: undefined, error, isLoading: false });
    const { result } = renderQuery(() =>
      Promise.reject(new Error("request failed")),
    );
    await waitFor(() => {
      expect(result.current.error).toBe(error);
    });
  });

  it("does not load the static data without a path", () => {
    mockLive.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: false,
    });
    const load = vi.fn(() => Promise.resolve(["static"]));
    renderHook(
      () =>
        useLiveBackedQuery({
          load,
          parse: () => [],
          path: undefined,
          queryKey: ["items"],
        }),
      { wrapper: makeWrapper(new QueryClient()) },
    );
    expect(load).not.toHaveBeenCalled();
  });
});
