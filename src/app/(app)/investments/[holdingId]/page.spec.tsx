import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HoldingDetailPage from "@/app/(app)/investments/[holdingId]/page";
import { DELETE_HISTORY_ENTRY_DIALOG_COPY as DIALOG_COPY } from "@/components/investments/DeleteHistoryEntryDialog";
import { HOLDING_DETAIL_VIEW_COPY as VIEW_COPY } from "@/components/investments/HoldingDetailView/HoldingDetailView.copy";
import { formatCalendarDay } from "@/lib/dates";

const { deleteTrade, deleteValue } = vi.hoisted(() => ({
  deleteTrade: vi.fn(),
  deleteValue: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ holdingId: "bonds" }),
}));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));
vi.mock("@/hooks/use-investment-accounts", () => ({
  useInvestmentAccounts: () => ({
    accounts: [{ id: "bonds", name: "Bonds", targetPercent: 40 }],
    isLoading: false,
  }),
}));
vi.mock("@/hooks/use-investment-trades", () => ({
  useInvestmentTrades: () => ({
    isLoading: false,
    trades: [
      {
        amount: 480,
        createdAt: new Date("2026-12-10T15:00:00Z"),
        date: "2026-12-10",
        holdingId: "bonds",
        id: "trade-9",
        kind: "sell",
      },
    ],
  }),
}));
vi.mock("@/hooks/use-holding-values", () => ({
  useHoldingValues: () => ({
    isLoading: false,
    values: [
      {
        date: "2026-12-01",
        holdingId: "bonds",
        id: "value-9",
        recordedAt: new Date("2026-12-01T15:00:00Z"),
        value: 9600,
      },
    ],
  }),
}));
vi.mock("@/hooks/use-record-investment-trades", () => ({
  useRecordInvestmentTrades: () => ({ deleteTrade, updateTrade: vi.fn() }),
}));
vi.mock("@/hooks/use-record-holding-value", () => ({
  useRecordHoldingValue: () => ({
    deleteValue,
    monthHoldingBalances: undefined,
    recordValue: vi.fn(),
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  deleteTrade.mockResolvedValue(undefined);
  deleteValue.mockResolvedValue(undefined);
  render(<HoldingDetailPage />);
});

afterEach(cleanup);

function press(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

const deleteTradeButton = VIEW_COPY.deleteTradeLabel({
  date: formatCalendarDay("2026-12-10"),
});
const deleteValueButton = VIEW_COPY.deleteValueLabel({
  date: formatCalendarDay("2026-12-01"),
});

describe("HoldingDetailPage — deleting from the history", () => {
  it("deletes no trade until confirmed", () => {
    press(deleteTradeButton);
    expect(deleteTrade).not.toHaveBeenCalled();
  });

  it("deletes the trade once confirmed", async () => {
    press(deleteTradeButton);
    press(DIALOG_COPY.confirmButton);
    await waitFor(() => {
      expect(deleteTrade).toHaveBeenCalledExactlyOnceWith("trade-9");
    });
  });

  it("deletes no value until confirmed", () => {
    press(deleteValueButton);
    expect(deleteValue).not.toHaveBeenCalled();
  });

  it("deletes the value once confirmed", async () => {
    press(deleteValueButton);
    press(DIALOG_COPY.confirmButton);
    await waitFor(() => {
      expect(deleteValue).toHaveBeenCalledExactlyOnceWith("value-9");
    });
  });
});
