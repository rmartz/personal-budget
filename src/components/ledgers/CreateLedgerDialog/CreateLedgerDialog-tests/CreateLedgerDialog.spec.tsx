import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CREATE_LEDGER_DIALOG_COPY } from "@/components/ledgers/copy";
import { CreateLedgerDialog } from "@/components/ledgers/CreateLedgerDialog";
import { LEDGER_ADVANCED_SECTION_COPY } from "@/components/ledgers/LedgerAdvancedSection";
import { STARTING_BALANCE_FIELDS_COPY } from "@/components/ledgers/StartingBalanceFields";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import { RequestRefusedError } from "@/lib/http/request-refused-error";

afterEach(cleanup);

describe("CreateLedgerDialog", () => {
  const onClose = vi.fn();
  const onSubmit = vi.fn();

  describe("rendering", () => {
    it("renders the dialog title", () => {
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={onSubmit}
          onClose={onClose}
          isSubmitting={false}
        />,
      );
      expect(screen.getByText(CREATE_LEDGER_DIALOG_COPY.title)).toBeDefined();
    });

    it("renders the name field", () => {
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={onSubmit}
          onClose={onClose}
          isSubmitting={false}
        />,
      );
      expect(
        screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
      ).toBeDefined();
    });

    it("asks only for a name until Advanced is opened", () => {
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={onSubmit}
          onClose={onClose}
          isSubmitting={false}
        />,
      );
      const inputs = screen
        .getByRole("dialog")
        .querySelectorAll("input, select, textarea");
      expect([...inputs]).toEqual([
        screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
      ]);
    });

    it("renders the submit button", () => {
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={onSubmit}
          onClose={onClose}
          isSubmitting={false}
        />,
      );
      expect(
        screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton),
      ).toBeDefined();
    });

    it("renders the cancel button", () => {
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={onSubmit}
          onClose={onClose}
          isSubmitting={false}
        />,
      );
      expect(
        screen.getByText(CREATE_LEDGER_DIALOG_COPY.cancelButton),
      ).toBeDefined();
    });
  });

  describe("validation", () => {
    it("shows name required error when submitting with empty name", async () => {
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={onSubmit}
          onClose={onClose}
          isSubmitting={false}
        />,
      );
      fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));
      await waitFor(() => {
        expect(
          screen.getByText(
            FORM_ERRORS_COPY.requiredField({
              field: CREATE_LEDGER_DIALOG_COPY.nameLabel,
            }),
          ),
        ).toBeDefined();
      });
    });

    it("does not call onSubmit when name is empty", async () => {
      const mockSubmit = vi.fn();
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={mockSubmit}
          onClose={onClose}
          isSubmitting={false}
        />,
      );
      const submitBtn = screen.getByText(
        CREATE_LEDGER_DIALOG_COPY.submitButton,
      );
      fireEvent.click(submitBtn);
      await waitFor(() => {
        expect(mockSubmit).not.toHaveBeenCalled();
      });
    });
  });

  describe("submission", () => {
    it("calls onSubmit with the trimmed name", async () => {
      const mockSubmit = vi.fn().mockResolvedValue(undefined);
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={mockSubmit}
          onClose={onClose}
          isSubmitting={false}
        />,
      );
      fireEvent.change(
        screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
        {
          target: { value: "  My Ledger " },
        },
      );
      fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));
      await waitFor(() => {
        expect(mockSubmit).toHaveBeenCalledWith({ name: "My Ledger" });
      });
    });

    it("sends the starting cash and invested amounts typed", async () => {
      const mockSubmit = vi.fn().mockResolvedValue(undefined);
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={mockSubmit}
          onClose={onClose}
          isSubmitting={false}
        />,
      );
      fireEvent.change(
        screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
        { target: { value: "Travel" } },
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: LEDGER_ADVANCED_SECTION_COPY.title,
        }),
      );
      fireEvent.change(
        screen.getByLabelText(STARTING_BALANCE_FIELDS_COPY.cashLabel),
        { target: { value: "250" } },
      );
      fireEvent.change(
        screen.getByLabelText(STARTING_BALANCE_FIELDS_COPY.investedLabel),
        { target: { value: "1000" } },
      );
      fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));
      await waitFor(() => {
        expect(mockSubmit).toHaveBeenCalledWith({
          name: "Travel",
          startingCash: 250,
          startingInvested: 1000,
        });
      });
    });

    it("shows submit error when onSubmit rejects", async () => {
      const mockSubmit = vi
        .fn()
        .mockRejectedValue(new RequestRefusedError(400, "refused"));
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={mockSubmit}
          onClose={onClose}
          isSubmitting={false}
        />,
      );
      fireEvent.change(
        screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
        {
          target: { value: "Bad Ledger" },
        },
      );
      fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));
      await waitFor(() => {
        expect(
          screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitError),
        ).toBeDefined();
      });
    });

    it("clears the submit error when re-submitting with a validation failure", async () => {
      const mockSubmit = vi
        .fn()
        .mockRejectedValue(new RequestRefusedError(400, "refused"));
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={mockSubmit}
          onClose={onClose}
          isSubmitting={false}
        />,
      );
      fireEvent.change(
        screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
        { target: { value: "My Ledger" } },
      );
      fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));
      await waitFor(() => {
        expect(
          screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitError),
        ).toBeDefined();
      });
      // Clear the name to trigger a validation failure on re-submit
      fireEvent.change(
        screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
        { target: { value: "" } },
      );
      fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));
      expect(
        screen.queryByText(CREATE_LEDGER_DIALOG_COPY.submitError),
      ).toBeNull();
      expect(
        screen.getByText(
          FORM_ERRORS_COPY.requiredField({
            field: CREATE_LEDGER_DIALOG_COPY.nameLabel,
          }),
        ),
      ).toBeDefined();
    });

    it("disables the Submit button while isSubmitting is true", () => {
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={onSubmit}
          onClose={onClose}
          isSubmitting={true}
        />,
      );
      const submitBtn = screen
        .getByText(CREATE_LEDGER_DIALOG_COPY.createButton)
        .closest("button");
      expect(submitBtn?.disabled).toBe(true);
    });

    it("disables the Cancel button while isSubmitting is true", () => {
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={onSubmit}
          onClose={onClose}
          isSubmitting={true}
        />,
      );
      const cancelBtn = screen
        .getByText(CREATE_LEDGER_DIALOG_COPY.cancelButton)
        .closest("button");
      expect(cancelBtn?.disabled).toBe(true);
    });

    it("does not call onClose when dismiss is attempted while isSubmitting is true", () => {
      const onCloseMock = vi.fn();
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={vi.fn()}
          onClose={onCloseMock}
          isSubmitting={true}
        />,
      );
      fireEvent.keyDown(document, { key: "Escape", bubbles: true });
      expect(onCloseMock).not.toHaveBeenCalled();
    });
  });

  describe("when a create may have been saved", () => {
    function renderMustRetry() {
      render(
        <CreateLedgerDialog
          open={true}
          onSubmit={onSubmit}
          onClose={onClose}
          isSubmitting={false}
          mustRetry
        />,
      );
    }

    it("says it couldn't confirm the ledger was created", () => {
      renderMustRetry();
      expect(
        screen.getByText(CREATE_LEDGER_DIALOG_COPY.unclearError),
      ).toBeDefined();
    });

    it("locks the name", () => {
      renderMustRetry();
      expect(
        screen.getByLabelText<HTMLInputElement>(
          CREATE_LEDGER_DIALOG_COPY.nameLabel,
        ).disabled,
      ).toBe(true);
    });

    it("offers Try again", () => {
      renderMustRetry();
      expect(
        screen.getByRole("button", {
          name: CREATE_LEDGER_DIALOG_COPY.retryButton,
        }),
      ).toBeDefined();
    });
  });

  it("locks the name while creating", () => {
    render(
      <CreateLedgerDialog
        open={true}
        onSubmit={onSubmit}
        onClose={onClose}
        isSubmitting
      />,
    );
    expect(
      screen.getByLabelText<HTMLInputElement>(
        CREATE_LEDGER_DIALOG_COPY.nameLabel,
      ).disabled,
    ).toBe(true);
  });
});
