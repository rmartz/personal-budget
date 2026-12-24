import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ACCOUNT_DELETION_DIALOG_COPY,
  AccountDeletionDialog,
  type AccountDeletionDialogProps,
} from "@/components/profile/AccountDeletionDialog";
import { DATA_BACKUP_COPY } from "@/components/profile/DataBackupCard/DataBackupCard.copy";
import { ACCOUNT_DELETION_CONFIRMATION } from "@/lib/account-deletion";
import { DataExportTooLargeError } from "@/lib/data-export/format";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

afterEach(cleanup);

function makeProps(
  overrides: Partial<AccountDeletionDialogProps> = {},
): AccountDeletionDialogProps {
  return {
    onDelete: vi.fn(() => Promise.resolve("deleted" as const)),
    onExport: vi.fn(() => Promise.resolve("export.json")),
    onOpenChange: vi.fn(),
    onReauthenticate: vi.fn(() => Promise.resolve()),
    onSignInAgain: vi.fn(),
    open: true,
    reauthMethod: "password",
    ...overrides,
  };
}

function confirmField(): HTMLElement {
  return screen.getByLabelText(
    ACCOUNT_DELETION_DIALOG_COPY.confirmLabel({
      word: ACCOUNT_DELETION_CONFIRMATION,
    }),
  );
}

function deleteButton(): HTMLButtonElement {
  return screen.getByRole("button", {
    name: ACCOUNT_DELETION_DIALOG_COPY.confirmButton,
  });
}

function typeAndDelete() {
  fireEvent.change(confirmField(), {
    target: { value: ACCOUNT_DELETION_CONFIRMATION },
  });
  fireEvent.click(deleteButton());
}

async function signInWithPassword(password: string) {
  fireEvent.change(
    await screen.findByLabelText(ACCOUNT_DELETION_DIALOG_COPY.passwordLabel),
    { target: { value: password } },
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: ACCOUNT_DELETION_DIALOG_COPY.reauthPasswordButton,
    }),
  );
}

describe("AccountDeletionDialog", () => {
  it("says the deletion can't be undone", () => {
    render(<AccountDeletionDialog {...makeProps()} />);
    expect(
      screen.getByText(ACCOUNT_DELETION_DIALOG_COPY.description),
    ).toBeDefined();
  });

  it("won't delete until the word is typed", () => {
    render(<AccountDeletionDialog {...makeProps()} />);
    fireEvent.change(confirmField(), { target: { value: "delet" } });
    expect(deleteButton().disabled).toBe(true);
  });

  it("deletes once the word is typed", async () => {
    const onDelete = vi.fn(() => Promise.resolve("deleted" as const));
    render(<AccountDeletionDialog {...makeProps({ onDelete })} />);
    typeAndDelete();
    await vi.waitFor(() => {
      expect(onDelete).toHaveBeenCalledOnce();
    });
  });

  it("accepts the word in capitals", () => {
    render(<AccountDeletionDialog {...makeProps()} />);
    fireEvent.change(confirmField(), {
      target: { value: ` ${ACCOUNT_DELETION_CONFIRMATION.toUpperCase()} ` },
    });
    expect(deleteButton().disabled).toBe(false);
  });

  it("says a failed deletion can be tried again", async () => {
    const onDelete = vi.fn(() => Promise.resolve("failed" as const));
    render(<AccountDeletionDialog {...makeProps({ onDelete })} />);
    typeAndDelete();
    expect((await screen.findByRole("alert")).textContent).toBe(
      ACCOUNT_DELETION_DIALOG_COPY.failed,
    );
  });

  it("asks for the password when the sign-in is too old", async () => {
    const onDelete = vi.fn(() => Promise.resolve("sign-in-required" as const));
    render(<AccountDeletionDialog {...makeProps({ onDelete })} />);
    typeAndDelete();
    expect(
      await screen.findByLabelText(ACCOUNT_DELETION_DIALOG_COPY.passwordLabel),
    ).toBeDefined();
  });

  it("signs in again with the password typed", async () => {
    const onDelete = vi.fn(() => Promise.resolve("sign-in-required" as const));
    const onReauthenticate = vi.fn(() => Promise.resolve());
    render(
      <AccountDeletionDialog {...makeProps({ onDelete, onReauthenticate })} />,
    );
    typeAndDelete();
    await signInWithPassword("hunter2");
    await vi.waitFor(() => {
      expect(onReauthenticate).toHaveBeenCalledWith("hunter2");
    });
  });

  it("deletes again once signed in", async () => {
    const onDelete = vi
      .fn<AccountDeletionDialogProps["onDelete"]>()
      .mockResolvedValueOnce("sign-in-required")
      .mockResolvedValue("deleted");
    render(<AccountDeletionDialog {...makeProps({ onDelete })} />);
    typeAndDelete();
    await signInWithPassword("hunter2");
    await vi.waitFor(() => {
      expect(onDelete).toHaveBeenCalledTimes(2);
    });
  });

  it("treats a sign-in refused for a disabled account as a failed deletion", async () => {
    const onDelete = vi.fn(() => Promise.resolve("sign-in-required" as const));
    const onReauthenticate = vi.fn(() =>
      Promise.reject(
        Object.assign(new Error(), { code: "auth/user-disabled" }),
      ),
    );
    render(
      <AccountDeletionDialog {...makeProps({ onDelete, onReauthenticate })} />,
    );
    typeAndDelete();
    await signInWithPassword("hunter2");
    expect((await screen.findByRole("alert")).textContent).toBe(
      ACCOUNT_DELETION_DIALOG_COPY.failed,
    );
  });

  it("retries a failed deletion without signing in again", async () => {
    const onDelete = vi
      .fn<AccountDeletionDialogProps["onDelete"]>()
      .mockResolvedValueOnce("sign-in-required")
      .mockResolvedValueOnce("failed")
      .mockResolvedValue("deleted");
    const onReauthenticate = vi.fn(() => Promise.resolve());
    render(
      <AccountDeletionDialog {...makeProps({ onDelete, onReauthenticate })} />,
    );
    typeAndDelete();
    await signInWithPassword("hunter2");
    fireEvent.click(
      await screen.findByRole("button", {
        name: ACCOUNT_DELETION_DIALOG_COPY.confirmButton,
      }),
    );
    await vi.waitFor(() => {
      expect(onDelete).toHaveBeenCalledTimes(3);
    });
    expect(onReauthenticate).toHaveBeenCalledOnce();
  });

  it("asks for a password before signing in again", async () => {
    const onDelete = vi.fn(() => Promise.resolve("sign-in-required" as const));
    render(<AccountDeletionDialog {...makeProps({ onDelete })} />);
    typeAndDelete();
    fireEvent.click(
      await screen.findByRole("button", {
        name: ACCOUNT_DELETION_DIALOG_COPY.reauthPasswordButton,
      }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      FORM_ERRORS_COPY.requiredField({
        field: ACCOUNT_DELETION_DIALOG_COPY.passwordLabel,
      }),
    );
  });

  it("says when the password is wrong", async () => {
    const onDelete = vi.fn(() => Promise.resolve("sign-in-required" as const));
    const onReauthenticate = vi.fn(() =>
      Promise.reject(
        Object.assign(new Error(), { code: "auth/invalid-credential" }),
      ),
    );
    render(
      <AccountDeletionDialog {...makeProps({ onDelete, onReauthenticate })} />,
    );
    typeAndDelete();
    await signInWithPassword("wrong");
    expect((await screen.findByRole("alert")).textContent).toBe(
      ACCOUNT_DELETION_DIALOG_COPY.reauthWrongPassword,
    );
  });

  it("signs a Google account in with the popup", async () => {
    const onDelete = vi
      .fn<AccountDeletionDialogProps["onDelete"]>()
      .mockResolvedValueOnce("sign-in-required")
      .mockResolvedValue("deleted");
    const onReauthenticate = vi.fn(() => Promise.resolve());
    render(
      <AccountDeletionDialog
        {...makeProps({ onDelete, onReauthenticate, reauthMethod: "google" })}
      />,
    );
    typeAndDelete();
    fireEvent.click(
      await screen.findByRole("button", {
        name: ACCOUNT_DELETION_DIALOG_COPY.reauthGoogleButton,
      }),
    );
    await vi.waitFor(() => {
      expect(onReauthenticate).toHaveBeenCalledWith(undefined);
    });
  });

  it("offers a sign-out for any other sign-in", async () => {
    const onDelete = vi.fn(() => Promise.resolve("sign-in-required" as const));
    const onSignInAgain = vi.fn();
    render(
      <AccountDeletionDialog
        {...makeProps({
          onDelete,
          onSignInAgain,
          reauthMethod: "sign-in-again",
        })}
      />,
    );
    typeAndDelete();
    fireEvent.click(
      await screen.findByRole("button", {
        name: ACCOUNT_DELETION_DIALOG_COPY.signOutButton,
      }),
    );
    expect(onSignInAgain).toHaveBeenCalledOnce();
  });

  it("offers no delete button until the user signs out and back in", async () => {
    const onDelete = vi.fn(() => Promise.resolve("sign-in-required" as const));
    render(
      <AccountDeletionDialog
        {...makeProps({ onDelete, reauthMethod: "sign-in-again" })}
      />,
    );
    typeAndDelete();
    await screen.findByRole("button", {
      name: ACCOUNT_DELETION_DIALOG_COPY.signOutButton,
    });
    expect(
      screen.queryByRole("button", {
        name: ACCOUNT_DELETION_DIALOG_COPY.reauthPasswordButton,
      }),
    ).toBeNull();
  });

  it("exports the data first when asked", async () => {
    render(<AccountDeletionDialog {...makeProps()} />);
    fireEvent.click(
      screen.getByRole("button", {
        name: ACCOUNT_DELETION_DIALOG_COPY.exportFirstButton,
      }),
    );
    expect((await screen.findByRole("status")).textContent).toBe(
      DATA_BACKUP_COPY.exported("export.json"),
    );
  });

  it("says when the data is too large to export", async () => {
    const onExport = vi.fn(() => Promise.reject(new DataExportTooLargeError()));
    render(<AccountDeletionDialog {...makeProps({ onExport })} />);
    fireEvent.click(
      screen.getByRole("button", {
        name: ACCOUNT_DELETION_DIALOG_COPY.exportFirstButton,
      }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      DATA_BACKUP_COPY.exportTooLarge,
    );
  });
});
