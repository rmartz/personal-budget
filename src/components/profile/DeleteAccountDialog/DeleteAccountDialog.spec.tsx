import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DELETE_ACCOUNT_DIALOG_COPY,
  DeleteAccountDialog,
  type DeleteAccountDialogProps,
} from "@/components/profile/DeleteAccountDialog";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

afterEach(cleanup);

function makeProps(
  overrides: Partial<DeleteAccountDialogProps> = {},
): DeleteAccountDialogProps {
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
    DELETE_ACCOUNT_DIALOG_COPY.confirmLabel({ word: "delete" }),
  );
}

function deleteButton(): HTMLButtonElement {
  return screen.getByRole("button", {
    name: DELETE_ACCOUNT_DIALOG_COPY.confirmButton,
  });
}

function typeAndDelete() {
  fireEvent.change(confirmField(), { target: { value: "delete" } });
  fireEvent.click(deleteButton());
}

describe("DeleteAccountDialog", () => {
  it("says the deletion can't be undone", () => {
    render(<DeleteAccountDialog {...makeProps()} />);
    expect(
      screen.getByText(DELETE_ACCOUNT_DIALOG_COPY.description),
    ).toBeDefined();
  });

  it("won't delete until the word is typed", () => {
    render(<DeleteAccountDialog {...makeProps()} />);
    fireEvent.change(confirmField(), { target: { value: "delet" } });
    expect(deleteButton().disabled).toBe(true);
  });

  it("deletes once the word is typed", async () => {
    const onDelete = vi.fn(() => Promise.resolve("deleted" as const));
    render(<DeleteAccountDialog {...makeProps({ onDelete })} />);
    typeAndDelete();
    await vi.waitFor(() => {
      expect(onDelete).toHaveBeenCalledOnce();
    });
  });

  it("accepts the word in capitals", () => {
    render(<DeleteAccountDialog {...makeProps()} />);
    fireEvent.change(confirmField(), { target: { value: " DELETE " } });
    expect(deleteButton().disabled).toBe(false);
  });

  it("says a failed deletion left the account locked", async () => {
    const onDelete = vi.fn(() => Promise.resolve("failed" as const));
    render(<DeleteAccountDialog {...makeProps({ onDelete })} />);
    typeAndDelete();
    expect((await screen.findByRole("alert")).textContent).toBe(
      DELETE_ACCOUNT_DIALOG_COPY.failed,
    );
  });

  it("asks for the password when the sign-in is too old", async () => {
    const onDelete = vi.fn(() => Promise.resolve("sign-in-required" as const));
    render(<DeleteAccountDialog {...makeProps({ onDelete })} />);
    typeAndDelete();
    expect(
      await screen.findByLabelText(DELETE_ACCOUNT_DIALOG_COPY.passwordLabel),
    ).toBeDefined();
  });

  it("signs in with the password, then deletes again", async () => {
    const onDelete = vi
      .fn<DeleteAccountDialogProps["onDelete"]>()
      .mockResolvedValueOnce("sign-in-required")
      .mockResolvedValue("deleted");
    const onReauthenticate = vi.fn(() => Promise.resolve());
    render(
      <DeleteAccountDialog {...makeProps({ onDelete, onReauthenticate })} />,
    );
    typeAndDelete();
    fireEvent.change(
      await screen.findByLabelText(DELETE_ACCOUNT_DIALOG_COPY.passwordLabel),
      { target: { value: "hunter2" } },
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: DELETE_ACCOUNT_DIALOG_COPY.reauthPasswordButton,
      }),
    );
    await vi.waitFor(() => {
      expect(onDelete).toHaveBeenCalledTimes(2);
    });
    expect(onReauthenticate).toHaveBeenCalledWith("hunter2");
  });

  it("retries a failed deletion without signing in again", async () => {
    const onDelete = vi
      .fn<DeleteAccountDialogProps["onDelete"]>()
      .mockResolvedValueOnce("sign-in-required")
      .mockResolvedValueOnce("failed")
      .mockResolvedValue("deleted");
    const onReauthenticate = vi.fn(() => Promise.resolve());
    render(
      <DeleteAccountDialog {...makeProps({ onDelete, onReauthenticate })} />,
    );
    typeAndDelete();
    fireEvent.change(
      await screen.findByLabelText(DELETE_ACCOUNT_DIALOG_COPY.passwordLabel),
      { target: { value: "hunter2" } },
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: DELETE_ACCOUNT_DIALOG_COPY.reauthPasswordButton,
      }),
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: DELETE_ACCOUNT_DIALOG_COPY.confirmButton,
      }),
    );
    await vi.waitFor(() => {
      expect(onDelete).toHaveBeenCalledTimes(3);
    });
    expect(onReauthenticate).toHaveBeenCalledOnce();
  });

  it("asks for a password before signing in again", async () => {
    const onDelete = vi.fn(() => Promise.resolve("sign-in-required" as const));
    render(<DeleteAccountDialog {...makeProps({ onDelete })} />);
    typeAndDelete();
    fireEvent.click(
      await screen.findByRole("button", {
        name: DELETE_ACCOUNT_DIALOG_COPY.reauthPasswordButton,
      }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      FORM_ERRORS_COPY.requiredField({
        field: DELETE_ACCOUNT_DIALOG_COPY.passwordLabel,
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
      <DeleteAccountDialog {...makeProps({ onDelete, onReauthenticate })} />,
    );
    typeAndDelete();
    fireEvent.change(
      await screen.findByLabelText(DELETE_ACCOUNT_DIALOG_COPY.passwordLabel),
      { target: { value: "wrong" } },
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: DELETE_ACCOUNT_DIALOG_COPY.reauthPasswordButton,
      }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      DELETE_ACCOUNT_DIALOG_COPY.reauthWrongPassword,
    );
  });

  it("signs a Google account in with the popup", async () => {
    const onDelete = vi
      .fn<DeleteAccountDialogProps["onDelete"]>()
      .mockResolvedValueOnce("sign-in-required")
      .mockResolvedValue("deleted");
    const onReauthenticate = vi.fn(() => Promise.resolve());
    render(
      <DeleteAccountDialog
        {...makeProps({ onDelete, onReauthenticate, reauthMethod: "google" })}
      />,
    );
    typeAndDelete();
    fireEvent.click(
      await screen.findByRole("button", {
        name: DELETE_ACCOUNT_DIALOG_COPY.reauthGoogleButton,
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
      <DeleteAccountDialog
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
        name: DELETE_ACCOUNT_DIALOG_COPY.signOutButton,
      }),
    );
    expect(onSignInAgain).toHaveBeenCalledOnce();
  });

  it("offers no delete button until the user signs out and back in", async () => {
    const onDelete = vi.fn(() => Promise.resolve("sign-in-required" as const));
    render(
      <DeleteAccountDialog
        {...makeProps({ onDelete, reauthMethod: "sign-in-again" })}
      />,
    );
    typeAndDelete();
    await screen.findByRole("button", {
      name: DELETE_ACCOUNT_DIALOG_COPY.signOutButton,
    });
    expect(
      screen.queryByRole("button", {
        name: DELETE_ACCOUNT_DIALOG_COPY.reauthPasswordButton,
      }),
    ).toBeNull();
  });

  it("exports the data first when asked", async () => {
    render(<DeleteAccountDialog {...makeProps()} />);
    fireEvent.click(
      screen.getByRole("button", {
        name: DELETE_ACCOUNT_DIALOG_COPY.exportFirstButton,
      }),
    );
    expect((await screen.findByRole("status")).textContent).toBe(
      DELETE_ACCOUNT_DIALOG_COPY.exported({ filename: "export.json" }),
    );
  });
});
