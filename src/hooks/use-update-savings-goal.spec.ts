import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useUpdateSavingsGoal } from "@/hooks/use-update-savings-goal";

const mockMoveSavingsGoal = vi.fn();
const mockEditSavingsGoal = vi.fn();

vi.mock("@/services/goal-edit", () => ({
  editSavingsGoal: (...args: unknown[]): Promise<void> =>
    mockEditSavingsGoal(...args) as Promise<void>,
}));

vi.mock("@/services/savings-goals", () => ({
  moveSavingsGoal: (...args: unknown[]): Promise<void> =>
    mockMoveSavingsGoal(...args) as Promise<void>,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useUpdateSavingsGoal", () => {
  describe("editGoal", () => {
    it("saves through editSavingsGoal, in the goal's own ledger", async () => {
      mockEditSavingsGoal.mockResolvedValue(undefined);
      const { result } = renderHook(() =>
        useUpdateSavingsGoal("uid-1", "ledger-1"),
      );

      await act(async () => {
        await result.current.editGoal("goal-1", {
          name: "Vacation Fund",
          targetAmount: 3000,
        });
      });

      expect(mockEditSavingsGoal).toHaveBeenCalledWith(
        "uid-1",
        { id: "goal-1", ledgerId: "ledger-1" },
        { name: "Vacation Fund", targetAmount: 3000, ledgerId: "ledger-1" },
      );
    });

    it("rejects when editSavingsGoal rejects", async () => {
      mockEditSavingsGoal.mockRejectedValue(
        new Error("Savings goal goal-1 no longer exists"),
      );
      const { result } = renderHook(() =>
        useUpdateSavingsGoal("uid-1", "ledger-1"),
      );

      await expect(
        act(async () => {
          await result.current.editGoal("goal-1", {
            name: "X",
            targetAmount: 1,
          });
        }),
      ).rejects.toThrow("no longer exists");
    });

    it("sets isSubmitting to true during submission and false after", async () => {
      let resolve!: () => void;
      mockEditSavingsGoal.mockReturnValue(
        new Promise<void>((r) => {
          resolve = r;
        }),
      );

      const { result } = renderHook(() =>
        useUpdateSavingsGoal("uid-1", "ledger-1"),
      );

      let editPromise!: Promise<void>;
      act(() => {
        editPromise = result.current.editGoal("goal-1", {
          name: "Test",
          targetAmount: 1000,
        });
      });

      expect(result.current.isSubmitting).toBe(true);

      await act(async () => {
        resolve();
        await editPromise;
      });

      expect(result.current.isSubmitting).toBe(false);
    });

    it("throws and resets isSubmitting when uid is empty", async () => {
      const { result } = renderHook(() => useUpdateSavingsGoal("", "ledger-1"));

      await expect(
        act(async () => {
          await result.current.editGoal("goal-1", {
            name: "X",
            targetAmount: 1,
          });
        }),
      ).rejects.toThrow("Cannot update goal: missing uid or ledgerId");

      expect(result.current.isSubmitting).toBe(false);
    });
  });

  describe("reorderGoal", () => {
    it("moves the goal to its new place in one write", async () => {
      mockMoveSavingsGoal.mockResolvedValue(undefined);
      const { result } = renderHook(() =>
        useUpdateSavingsGoal("uid-1", "ledger-1"),
      );

      await act(async () => {
        await result.current.reorderGoal("goal-b", ["goal-b", "goal-a"]);
      });

      expect(mockMoveSavingsGoal).toHaveBeenCalledExactlyOnceWith(
        "uid-1",
        "ledger-1",
        "goal-b",
        ["goal-b", "goal-a"],
      );
    });

    it("rejects when the move is refused", async () => {
      mockMoveSavingsGoal.mockRejectedValue(new Error("refused"));
      const { result } = renderHook(() =>
        useUpdateSavingsGoal("uid-1", "ledger-1"),
      );

      await expect(
        act(async () => {
          await result.current.reorderGoal("goal-a", ["goal-b", "goal-a"]);
        }),
      ).rejects.toThrow("refused");
    });

    it("throws and resets isSubmitting when ledgerId is empty", async () => {
      const { result } = renderHook(() => useUpdateSavingsGoal("uid-1", ""));

      await expect(
        act(async () => {
          await result.current.reorderGoal("goal-a", ["goal-b", "goal-a"]);
        }),
      ).rejects.toThrow("Cannot reorder goal: missing uid or ledgerId");

      expect(result.current.isSubmitting).toBe(false);
    });
  });
});
