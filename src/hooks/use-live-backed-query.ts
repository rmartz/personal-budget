"use client";

import { useQuery } from "@tanstack/react-query";
import type { DataSnapshot } from "firebase/database";

import { useRealtimeSubscription } from "./use-realtime-subscription";

export interface LiveBackedQueryOptions<T> {
  /** Loads the data once through the server data layer (an `/api` endpoint). */
  load: () => Promise<T>;
  parse: (snapshot: DataSnapshot) => T;
  /** The RTDB path for live updates; `undefined` disables both sources. */
  path: string | undefined;
  queryKey: readonly unknown[];
}

/**
 * Loads data from its static endpoint and keeps an RTDB subscription to the
 * same data as a live layer on top. The live value supersedes the static one
 * as soon as it arrives. The result is loading while neither source has data
 * and one is still loading, and reports an error only once both have settled
 * without data.
 */
export function useLiveBackedQuery<T>({
  load,
  parse,
  path,
  queryKey,
}: LiveBackedQueryOptions<T>) {
  const live = useRealtimeSubscription(path, parse);
  const loaded = useQuery({
    queryKey,
    queryFn: load,
    enabled: path !== undefined,
    // The live layer keeps the data fresh, so the static load runs once per key.
    staleTime: Infinity,
  });

  const data = live.data ?? loaded.data;
  const isLoading = data === undefined && (live.isLoading || loaded.isLoading);
  return {
    data,
    error:
      data === undefined && !isLoading
        ? (live.error ?? loaded.error ?? undefined)
        : undefined,
    isLoading,
  };
}
