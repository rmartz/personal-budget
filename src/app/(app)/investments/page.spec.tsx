import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  POSTURE_CARD_COPY,
  TARGET_ALLOCATION_COPY,
} from "@/components/investments/copy";
import { DELETE_HOLDING_DIALOG_COPY } from "@/components/investments/DeleteHoldingDialog.copy";
import { HOLDING_DIALOG_COPY } from "@/components/investments/HoldingDialog.copy";
import {
  type InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import {
  makeInvestmentAccount,
  makeInvestmentsSummary,
} from "@/lib/reconciliation/fixtures";
import * as accountsService from "@/services/investment-accounts";
import * as summaryService from "@/services/investments-summary";
import * as settingsService from "@/services/user-settings";

import InvestmentsPage from "./page";

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));
vi.mock("@/services/investment-accounts");
vi.mock("@/services/investments-summary");
vi.mock("@/services/user-settings");

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(cleanup);

/** Serves `before`, then `after` once the page refetches. */
async function renderPage(
  before: InvestmentAccount[],
  after: InvestmentAccount[] = before,
) {
  const respondWith = (accounts: InvestmentAccount[]) => ({
    accounts,
    ledgerFigures: [],
    posture: Posture.Balanced,
    summary: makeInvestmentsSummary(),
  });
  vi.mocked(summaryService.getInvestmentsSummary)
    .mockResolvedValueOnce(respondWith(before))
    .mockResolvedValue(respondWith(after));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <InvestmentsPage />
    </QueryClientProvider>,
  );
  await screen.findByText(TARGET_ALLOCATION_COPY.addButton);
}

const bonds = makeInvestmentAccount({
  currentPercent: 12,
  id: "bonds",
  name: "Bonds",
  targetPercent: 40,
});

describe("InvestmentsPage — holdings", () => {
  it("shows a first holding that doesn't reach 100%", async () => {
    await renderPage([], [bonds]);
    fireEvent.click(screen.getByText(TARGET_ALLOCATION_COPY.addButton));
    fireEvent.change(screen.getByLabelText(HOLDING_DIALOG_COPY.nameLabel), {
      target: { value: "Bonds" },
    });
    fireEvent.change(
      screen.getByLabelText(HOLDING_DIALOG_COPY.targetPercentLabel),
      { target: { value: "40" } },
    );
    fireEvent.click(screen.getByText(HOLDING_DIALOG_COPY.saveButton));
    expect(
      await screen.findByText(TARGET_ALLOCATION_COPY.totalNotFull(40)),
    ).toBeDefined();
  });

  it("writes every field of an edited holding", async () => {
    await renderPage([bonds]);
    fireEvent.click(
      screen.getByLabelText(TARGET_ALLOCATION_COPY.editLabel("Bonds")),
    );
    fireEvent.change(
      screen.getByLabelText(HOLDING_DIALOG_COPY.targetPercentLabel),
      { target: { value: "55" } },
    );
    fireEvent.click(screen.getByText(HOLDING_DIALOG_COPY.saveButton));
    await waitFor(() => {
      expect(accountsService.updateInvestmentAccount).toHaveBeenCalledWith(
        "uid-1",
        "bonds",
        { currentPercent: 12, name: "Bonds", targetPercent: 55 },
      );
    });
  });

  it("removes a deleted holding", async () => {
    await renderPage([bonds], []);
    fireEvent.click(
      screen.getByLabelText(TARGET_ALLOCATION_COPY.deleteLabel("Bonds")),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: DELETE_HOLDING_DIALOG_COPY.confirmButton,
      }),
    );
    expect(
      await screen.findByText(TARGET_ALLOCATION_COPY.noHoldings),
    ).toBeDefined();
  });
});

describe("InvestmentsPage — posture", () => {
  it("saves the chosen posture", async () => {
    await renderPage([]);
    fireEvent.click(screen.getByText(POSTURE_CARD_COPY.postureConservative));
    await waitFor(() => {
      expect(settingsService.updateUserSettings).toHaveBeenCalledWith("uid-1", {
        reconciliationPosture: Posture.Conservative,
      });
    });
  });

  it("says when the posture couldn't be saved", async () => {
    vi.mocked(settingsService.updateUserSettings).mockRejectedValue(
      new Error("denied"),
    );
    await renderPage([]);
    fireEvent.click(screen.getByText(POSTURE_CARD_COPY.postureConservative));
    expect(await screen.findByText(POSTURE_CARD_COPY.saveError)).toBeDefined();
  });
});
