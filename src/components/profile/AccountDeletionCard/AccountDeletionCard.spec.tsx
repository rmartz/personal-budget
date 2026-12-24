import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ACCOUNT_DELETION_CARD_COPY,
  AccountDeletionCard,
} from "@/components/profile/AccountDeletionCard";
import { ACCOUNT_DELETION_DIALOG_COPY } from "@/components/profile/AccountDeletionDialog";

afterEach(cleanup);

function renderCard() {
  render(
    <AccountDeletionCard
      reauthMethod="password"
      onDelete={vi.fn(() => Promise.resolve("deleted" as const))}
      onExport={vi.fn(() => Promise.resolve("export.json"))}
      onReauthenticate={vi.fn(() => Promise.resolve())}
      onSignInAgain={vi.fn()}
    />,
  );
}

describe("AccountDeletionCard", () => {
  it("keeps the dialog closed until asked", () => {
    renderCard();
    expect(screen.queryByText(ACCOUNT_DELETION_DIALOG_COPY.title)).toBeNull();
  });

  it("opens the dialog from its button", async () => {
    renderCard();
    fireEvent.click(
      screen.getByRole("button", {
        name: ACCOUNT_DELETION_CARD_COPY.deleteButton,
      }),
    );
    expect(
      await screen.findByText(ACCOUNT_DELETION_DIALOG_COPY.title),
    ).toBeDefined();
  });
});
