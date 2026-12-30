import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { ledgerFiguresRead } from "@/lib/reconciliation/ledger-figures-read";

const queryKey = ["ledger-figures", "uid-1"];

describe("ledgerFiguresRead", () => {
  it("settles at once with no figures on screen", async () => {
    await expect(
      ledgerFiguresRead(new QueryClient(), "uid-1"),
    ).resolves.toBeUndefined();
  });

  it("waits past a refetch that failed for one that succeeds", async () => {
    const client = new QueryClient();
    const queryFn = vi.fn().mockResolvedValue("before");
    const observer = new QueryObserver(client, {
      queryFn,
      queryKey,
      retry: false,
    });
    const stop = observer.subscribe(() => undefined);
    await observer.refetch();
    queryFn.mockRejectedValueOnce(new Error("offline"));
    await client.invalidateQueries({ queryKey });
    const onRead = vi.fn();
    const reading = async () => {
      await ledgerFiguresRead(client, "uid-1");
      onRead();
    };
    const read = reading();
    await Promise.resolve();
    expect(onRead).not.toHaveBeenCalled();
    queryFn.mockResolvedValueOnce("after");
    await client.refetchQueries({ queryKey });
    await read;
    expect(client.getQueryData(queryKey)).toBe("after");
    stop();
  });
});
