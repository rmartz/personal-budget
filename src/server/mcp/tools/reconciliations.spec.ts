import type { CallToolResult, McpServer } from "@modelcontextprotocol/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/data/read-month", () => ({
  readReconciliationMonth: vi.fn(),
}));

import {
  readReconciliationMonth,
  type ReconciliationMonthRead,
} from "@/server/data/read-month";
import { registerReconciliationTools } from "@/server/mcp/tools/reconciliations";

type ToolCallback = (
  args: { month: string },
  ctx: { http?: { authInfo?: { extra?: Record<string, unknown> } } },
) => Promise<CallToolResult>;

const read: ReconciliationMonthRead = {
  hasEnded: true,
  outcome: {
    completeness: { isComplete: true, missingAccountIds: [] },
    estimatedExpenseIds: ["electric"],
    holdingsNeeded: false,
    missingCardIds: [],
    missingHoldingIds: [],
    result: undefined,
  },
  reconciliation: null,
};

// Registers the tools on a stand-in server and returns get_reconciliation's callback.
function getReconciliationCallback(): ToolCallback {
  const registerTool = vi.fn();
  registerReconciliationTools({ registerTool } as unknown as McpServer);
  const call = registerTool.mock.calls.find(
    ([name]) => name === "get_reconciliation",
  );
  return call?.[2] as ToolCallback;
}

function callAs(uid: string, month: string): Promise<CallToolResult> {
  return getReconciliationCallback()(
    { month },
    { http: { authInfo: { extra: { uid } } } },
  );
}

beforeEach(() => {
  vi.mocked(readReconciliationMonth).mockReset();
});

describe("get_reconciliation", () => {
  it("reads the caller's month", async () => {
    vi.mocked(readReconciliationMonth).mockResolvedValue(read);
    await callAs("uid-1", "2026-11");
    expect(
      vi.mocked(readReconciliationMonth).mock.calls[0]?.slice(0, 2),
    ).toEqual(["uid-1", "2026-11"]);
  });

  it("returns what the Reconcile page's read returns", async () => {
    vi.mocked(readReconciliationMonth).mockResolvedValue(read);
    const result = await callAs("uid-1", "2026-11");
    const content = result.content[0];
    expect(
      content?.type === "text" ? JSON.parse(content.text) : undefined,
    ).toEqual(read);
  });

  it("rejects a malformed month", async () => {
    vi.mocked(readReconciliationMonth).mockResolvedValue(undefined);
    await expect(callAs("uid-1", "2026-13")).rejects.toThrow("YYYY-MM");
  });
});
