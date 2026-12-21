"use client";

import { useRef, useState } from "react";

import { useRecordKey } from "@/hooks/use-record-key";
import { isUnclearFailure } from "@/lib/http/request-refused-error";

export interface IdempotentCreateOptions<Body, Result> {
  /** Reloads what shows the record, so the user can see whether it was added. */
  refresh: () => void;
  send: (body: Body) => Promise<Result>;
}

/**
 * Sends a create dialog's record under one key, so sending it again can't add
 * a second record (#985). Once an attempt may have been saved (it failed
 * without a refusal), the dialog must offer only Try again (`mustRetry`), and
 * every later attempt resends that attempt's request unchanged, whatever
 * those later attempts' answers, since a refused retry says nothing about the
 * first one. Call `close` when the dialog closes: it reloads the list if an
 * attempt may have been saved, and makes a new key for the next record.
 */
export function useIdempotentCreate<Body, Result>({
  refresh,
  send,
}: IdempotentCreateOptions<Body, Result>) {
  const { key, renew } = useRecordKey();
  // The request of an attempt that may have been saved. A ref as well as
  // state, so a close right after a success sees it cleared.
  const maybeSaved = useRef<Body>(undefined);
  const [mustRetry, setMustRetry] = useState(false);

  function settle(body: Body | undefined) {
    maybeSaved.current = body;
    setMustRetry(body !== undefined);
  }

  /** Sends the record `build` makes with the key, or resends an attempt that may have been saved. */
  async function create(build: (key: string) => Body): Promise<Result> {
    const body = maybeSaved.current ?? build(key);
    try {
      const result = await send(body);
      settle(undefined);
      return result;
    } catch (error) {
      if (maybeSaved.current === undefined && isUnclearFailure(error)) {
        settle(body);
      }
      throw error;
    }
  }

  function close() {
    if (maybeSaved.current !== undefined) refresh();
    settle(undefined);
    renew();
  }

  return { close, create, mustRetry };
}
