import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DELETE_ACCOUNT_CARD_COPY,
  DeleteAccountCard,
} from "@/components/profile/DeleteAccountCard";
import { DELETE_ACCOUNT_DIALOG_COPY } from "@/components/profile/DeleteAccountDialog";

afterEach(cleanup);

function renderCard() {
  render(
    <DeleteAccountCard
      reauthMethod="password"
      onDelete={vi.fn(() => Promise.resolve("deleted" as const))}
      onExport={vi.fn(() => Promise.resolve("export.json"))}
      onReauthenticate={vi.fn(() => Promise.resolve())}
      onSignInAgain={vi.fn()}
    />,
  );
}

describe("DeleteAccountCard", () => {
  it("keeps the dialog closed until asked", () => {
    renderCard();
    expect(screen.queryByText(DELETE_ACCOUNT_DIALOG_COPY.title)).toBeNull();
  });

  it("opens the dialog from its button", async () => {
    renderCard();
    fireEvent.click(
      screen.getByRole("button", {
        name: DELETE_ACCOUNT_CARD_COPY.deleteButton,
      }),
    );
    expect(
      await screen.findByText(DELETE_ACCOUNT_DIALOG_COPY.title),
    ).toBeDefined();
  });
});
