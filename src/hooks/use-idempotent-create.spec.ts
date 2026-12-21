import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useIdempotentCreate } from "@/hooks/use-idempotent-create";
import { RequestRefusedError } from "@/lib/http/request-refused-error";

afterEach(cleanup);

interface Body {
  id: string;
  name: string;
}

const LOST = new TypeError("Failed to fetch");
const REFUSED = new RequestRefusedError(400, "refused");

function renderCreate(...answers: unknown[]) {
  const send = vi.fn<(body: Body) => Promise<string>>();
  for (const answer of answers) {
    if (answer instanceof Error) send.mockRejectedValueOnce(answer);
    else send.mockResolvedValueOnce("ok");
  }
  const refresh = vi.fn();
  const { result } = renderHook(() => useIdempotentCreate({ refresh, send }));
  return { refresh, result, send };
}

type Create = ReturnType<typeof useIdempotentCreate<Body, string>>;

async function attempt(result: { current: Create }, name: string) {
  await act(async () => {
    await result.current.create((id) => ({ id, name })).catch(() => undefined);
  });
}

function close(result: { current: Create }) {
  act(() => {
    result.current.close();
  });
}

describe("useIdempotentCreate", () => {
  it("sends the record with the key", async () => {
    const { result, send } = renderCreate("ok");
    await attempt(result, "Groceries");
    expect(send.mock.calls[0]?.[0]).toMatchObject({ name: "Groceries" });
  });

  it("asks for a retry after an attempt that may have been saved", async () => {
    const { result } = renderCreate(LOST);
    await attempt(result, "Groceries");
    expect(result.current.mustRetry).toBe(true);
  });

  it("resends that attempt's request, whatever the retry asks for", async () => {
    const { result, send } = renderCreate(LOST, "ok");
    await attempt(result, "Groceries");
    await attempt(result, "Changed");
    expect(send.mock.calls[1]?.[0]).toEqual(send.mock.calls[0]?.[0]);
  });

  it("still asks for a retry when the retry is refused", async () => {
    const { result } = renderCreate(LOST, REFUSED);
    await attempt(result, "Groceries");
    await attempt(result, "Groceries");
    expect(result.current.mustRetry).toBe(true);
  });

  it("stops asking for a retry once one succeeds", async () => {
    const { result } = renderCreate(LOST, "ok");
    await attempt(result, "Groceries");
    await attempt(result, "Groceries");
    expect(result.current.mustRetry).toBe(false);
  });

  it("doesn't ask for a retry after a refusal", async () => {
    const { result } = renderCreate(REFUSED);
    await attempt(result, "Groceries");
    expect(result.current.mustRetry).toBe(false);
  });

  it("sends the new details after a refusal, under the same key", async () => {
    const { result, send } = renderCreate(REFUSED, "ok");
    await attempt(result, "Groceries");
    await attempt(result, "Fixed");
    const [first, second] = send.mock.calls.map(([body]) => body);
    expect(second).toEqual({ id: first?.id, name: "Fixed" });
  });

  it("uses a new key once closed", async () => {
    const { result, send } = renderCreate("ok", "ok");
    await attempt(result, "Groceries");
    close(result);
    await attempt(result, "Groceries");
    const [first, second] = send.mock.calls.map(([body]) => body.id);
    expect(second).not.toBe(first);
  });

  it("refreshes when closed after an attempt that may have been saved", async () => {
    const { refresh, result } = renderCreate(LOST, REFUSED);
    await attempt(result, "Groceries");
    await attempt(result, "Groceries");
    close(result);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("doesn't refresh when closed after a successful retry", async () => {
    const { refresh, result } = renderCreate(LOST, "ok");
    await attempt(result, "Groceries");
    await attempt(result, "Groceries");
    close(result);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("stops asking for a retry once closed", async () => {
    const { result } = renderCreate(LOST);
    await attempt(result, "Groceries");
    close(result);
    expect(result.current.mustRetry).toBe(false);
  });
});
