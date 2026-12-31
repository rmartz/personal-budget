import type { CallToolResult, McpServer } from "@modelcontextprotocol/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/data/bills", () => ({
  getBillHistory: vi.fn(),
  listBills: vi.fn(),
}));
vi.mock("@/server/data/due-bills", () => ({
  writeDueBillsBeforeRead: vi.fn(),
}));

import { getBillHistory, listBills } from "@/server/data/bills";
import { writeDueBillsBeforeRead } from "@/server/data/due-bills";
import { registerBillTools } from "@/server/mcp/tools/bills";

type ToolCallback = (
  args: { id?: string },
  ctx: { http?: { authInfo?: { extra?: Record<string, unknown> } } },
) => Promise<CallToolResult>;

const rent = { bill: { id: "rent" }, ledgerName: "Home" };

function call(name: string, args: { id?: string } = {}) {
  const registerTool = vi.fn();
  registerBillTools({ registerTool } as unknown as McpServer);
  const callback = registerTool.mock.calls.find(
    ([tool]) => tool === name,
  )?.[2] as ToolCallback;
  return callback(args, { http: { authInfo: { extra: { uid: "uid-1" } } } });
}

function answer({ content: [content] }: CallToolResult): unknown {
  return content?.type === "text" ? JSON.parse(content.text) : undefined;
}

beforeEach(() => {
  // Still December 21 in UTC−12, the server's day.
  vi.useFakeTimers({
    now: new Date("2026-12-22T06:00:00.000Z"),
    toFake: ["Date"],
  });
  vi.mocked(listBills).mockResolvedValue([rent] as never);
  vi.mocked(getBillHistory).mockResolvedValue(rent as never);
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("list_bills", () => {
  it("returns what the Bills page's read returns", async () => {
    expect(answer(await call("list_bills"))).toEqual([rent]);
  });

  it("reads the caller's Bills as of the server's day", async () => {
    await call("list_bills");
    expect(listBills).toHaveBeenCalledExactlyOnceWith("uid-1", "2026-12-21");
  });

  it("writes the due payments first", async () => {
    await call("list_bills");
    expect(
      vi.mocked(writeDueBillsBeforeRead).mock.invocationCallOrder[0],
    ).toBeLessThan(vi.mocked(listBills).mock.invocationCallOrder[0] ?? 0);
  });
});

describe("get_bill_history", () => {
  it("returns what the Bill's page's read returns", async () => {
    expect(answer(await call("get_bill_history", { id: "rent" }))).toEqual(
      rent,
    );
  });

  it("fails for a Bill that doesn't exist", async () => {
    vi.mocked(getBillHistory).mockResolvedValue(undefined);
    expect(await call("get_bill_history", { id: "nope" })).toEqual({
      content: [{ text: "Bill not found: nope", type: "text" }],
      isError: true,
    });
  });
});
