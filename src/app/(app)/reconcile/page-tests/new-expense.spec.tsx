import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  reconciliationState,
  renderPage,
  storedState,
} from "@/app/(app)/reconcile/page-tests/fixtures";
import { CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { EXPENSE_PAID_FROM_FIELD_COPY } from "@/components/expenses/ExpensePaidFromField/ExpensePaidFromField.copy";
import { CREATE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";
import { RECONCILE_VIEW_COPY } from "@/components/reconcile/ReconcileView.copy";
import {
  currentReconciliationMonth,
  shiftReconciliationMonth,
} from "@/lib/reconciliation/reconciliation-month";
import type * as CreditCardService from "@/services/credit-cards";
import { createCreditCard } from "@/services/credit-cards";
import { createReconciliationExpense } from "@/services/reconciliation-expenses";

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));

vi.mock("@/hooks/use-reconciliation", () => ({
  useReconciliation: () => reconciliationState(false),
}));

vi.mock("@/services/credit-cards", async (importOriginal) => ({
  ...(await importOriginal<typeof CreditCardService>()),
  createCreditCard: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/services/reconciliation-expenses", () => ({
  createReconciliationExpense: vi.fn(),
}));

vi.mock("@/hooks/use-stored-reconciliation", () => ({
  useStoredReconciliation: () => storedState(null),
}));

vi.mock("@/services/reconciliations", () => ({
  getReconciliation: vi.fn(() => Promise.resolve(null)),
  getReconciliationStatus: vi.fn(() =>
    Promise.resolve({ hasEnded: false, reconciliation: null }),
  ),
  patchReconciliation: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/**
 * Runs `run` at 06:00 on 1 December in New York: November has ended there,
 * but not at UTC−12, so it is still open.
 */
async function inEarlyDecember(run: () => Promise<void>) {
  const originalTZ = process.env["TZ"];
  process.env["TZ"] = "America/New_York";
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-01T11:00:00.000Z"));
  try {
    await run();
  } finally {
    vi.useRealTimers();
    if (originalTZ === undefined) delete process.env["TZ"];
    else process.env["TZ"] = originalTZ;
  }
}

async function addGym(month?: string) {
  renderPage(month);
  fireEvent.click(
    await screen.findByRole("button", {
      name: RECONCILE_VIEW_COPY.actionNewExpense,
    }),
  );
  fireEvent.change(
    screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
    {
      target: { value: "Gym" },
    },
  );
  fireEvent.change(
    screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
    { target: { value: "40" } },
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: CREATE_EXPENSE_DIALOG_COPY.submitButton,
    }),
  );
}

describe("ReconcilePage — new expense", () => {
  it("dates an expense added while an earlier month is open to that month", async () => {
    await inEarlyDecember(async () => {
      await addGym("2026-11");
      await waitFor(() => {
        expect(createReconciliationExpense).toHaveBeenCalledExactlyOnceWith(
          "uid-1",
          expect.objectContaining({ createdMonth: "2026-11" }),
        );
      });
    });
  });

  it("dates a card added from Paid from like the expense", async () => {
    await inEarlyDecember(async () => {
      renderPage("2026-11");
      fireEvent.click(
        await screen.findByRole("button", {
          name: RECONCILE_VIEW_COPY.actionNewExpense,
        }),
      );
      fireEvent.change(
        screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label),
        {
          target: {
            value: screen
              .getByRole("option", {
                name: EXPENSE_PAID_FROM_FIELD_COPY.addCard,
              })
              .getAttribute("value"),
          },
        },
      );
      const cardForm = within(
        await screen.findByRole("dialog", {
          name: CREDIT_CARD_DIALOG_COPY.addTitle,
        }),
      );
      fireEvent.change(
        cardForm.getByLabelText(CREDIT_CARD_DIALOG_COPY.nameLabel),
        { target: { value: "Travel Card" } },
      );
      fireEvent.click(
        cardForm.getByRole("button", {
          name: CREDIT_CARD_DIALOG_COPY.submitButton,
        }),
      );
      await waitFor(() => {
        expect(createCreditCard).toHaveBeenCalledExactlyOnceWith(
          { createdMonth: "2026-11", name: "Travel Card" },
          expect.any(String),
        );
      });
    });
  });

  it("dates an expense added while next month is open to this month", async () => {
    await addGym(shiftReconciliationMonth(currentReconciliationMonth(), 1));
    await waitFor(() => {
      expect(createReconciliationExpense).toHaveBeenCalledExactlyOnceWith(
        "uid-1",
        expect.objectContaining({ createdMonth: currentReconciliationMonth() }),
      );
    });
  });

  it("creates an expense charged to a card", async () => {
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", {
        name: RECONCILE_VIEW_COPY.actionNewExpense,
      }),
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "Gym" } },
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
      { target: { value: "40" } },
    );
    fireEvent.change(
      screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label),
      {
        target: { value: "rewards" },
      },
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: CREATE_EXPENSE_DIALOG_COPY.submitButton,
      }),
    );
    await waitFor(() => {
      expect(createReconciliationExpense).toHaveBeenCalledExactlyOnceWith(
        "uid-1",
        expect.objectContaining({ cardId: "rewards", name: "Gym" }),
      );
    });
  });
});
