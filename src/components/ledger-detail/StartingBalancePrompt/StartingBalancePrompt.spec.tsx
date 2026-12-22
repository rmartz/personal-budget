import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StartingBalancePrompt } from "@/components/ledger-detail/StartingBalancePrompt/StartingBalancePrompt";
import { STARTING_BALANCE_PROMPT_COPY } from "@/components/ledger-detail/StartingBalancePrompt/StartingBalancePrompt.copy";
import { STARTING_BALANCE_FIELDS_COPY } from "@/components/ledgers/StartingBalanceFields/StartingBalanceFields.copy";
import type { StartingParts } from "@/lib/ledgers/starting-balance";
import type { Ledger } from "@/lib/types";

afterEach(cleanup);

const ledger: Ledger = {
  id: "general",
  name: "General",
  cashBalance: 0,
  investmentBalance: 0,
  createdOn: "2026-12-01",
};

const OPEN: StartingParts = { cash: 0, invested: 0 };

function renderPrompt(isEmpty: boolean, parts: StartingParts | undefined) {
  const onLoadStarting = vi.fn(() => Promise.resolve(parts));
  const onSaveLedger = vi.fn(() => Promise.resolve());
  render(
    <StartingBalancePrompt
      ledger={ledger}
      isEmpty={isEmpty}
      onLoadStarting={onLoadStarting}
      onSaveLedger={onSaveLedger}
    />,
  );
  return { onLoadStarting, onSaveLedger };
}

describe("StartingBalancePrompt", () => {
  it("shows on an empty ledger whose starting balance can be set", async () => {
    renderPrompt(true, OPEN);
    expect(
      await screen.findByText(STARTING_BALANCE_PROMPT_COPY.title),
    ).toBeDefined();
  });

  it("stays hidden on a ledger with transactions", () => {
    const { onLoadStarting } = renderPrompt(false, OPEN);
    expect(onLoadStarting).not.toHaveBeenCalled();
  });

  it("stays hidden once its creation month has closed", async () => {
    const { onLoadStarting } = renderPrompt(true, undefined);
    await waitFor(() => {
      expect(onLoadStarting).toHaveBeenCalled();
    });
    expect(screen.queryByText(STARTING_BALANCE_PROMPT_COPY.title)).toBeNull();
  });

  it("saves both amounts through Edit ledger's path", async () => {
    const { onSaveLedger } = renderPrompt(true, OPEN);
    fireEvent.click(
      await screen.findByRole("button", {
        name: STARTING_BALANCE_PROMPT_COPY.openButton,
      }),
    );
    fireEvent.change(
      screen.getByLabelText(STARTING_BALANCE_FIELDS_COPY.cashLabel),
      { target: { value: "500" } },
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: STARTING_BALANCE_PROMPT_COPY.saveButton,
      }),
    );
    await waitFor(() => {
      expect(onSaveLedger).toHaveBeenCalledWith("general", {
        startingCash: 500,
        startingInvested: 0,
      });
    });
  });
});
