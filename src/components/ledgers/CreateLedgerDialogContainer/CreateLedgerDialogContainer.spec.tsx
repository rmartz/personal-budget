import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render as renderWithoutClient,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CREATE_LEDGER_DIALOG_COPY } from "@/components/ledgers/copy";
import { CreateLedgerDialogContainer } from "@/components/ledgers/CreateLedgerDialogContainer";
import { ledgersQueryKey } from "@/hooks/use-ledgers";
import { RequestRefusedError } from "@/lib/http/request-refused-error";

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: { uid: "test-uid" }, loading: false }),
}));

const mockMutateAsync = vi.fn();
vi.mock("@/hooks/use-create-ledger", () => ({
  useCreateLedger: () => ({
    isPending: false,
    mutateAsync: mockMutateAsync,
  }),
}));

let queryClient = new QueryClient();

function render(ui: ReactElement) {
  queryClient = new QueryClient();
  return renderWithoutClient(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("CreateLedgerDialogContainer", () => {
  it("renders CreateLedgerDialog when open", () => {
    render(
      <CreateLedgerDialogContainer
        open={true}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );
    expect(screen.getByText(CREATE_LEDGER_DIALOG_COPY.title)).toBeDefined();
  });

  it("does not render CreateLedgerDialog content when closed", () => {
    render(
      <CreateLedgerDialogContainer
        open={false}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );
    expect(screen.queryByText(CREATE_LEDGER_DIALOG_COPY.title)).toBeNull();
  });

  it("calls mutateAsync with the ledger and its key on valid submission", async () => {
    mockMutateAsync.mockResolvedValue({ id: "ledger-9" });
    render(
      <CreateLedgerDialogContainer
        open={true}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    fireEvent.change(
      screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
      { target: { value: "My New Ledger" } },
    );
    fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        id: expect.stringMatching(/^[-0-9A-Za-z_]{20}$/) as unknown,
        name: "My New Ledger",
      });
    });
  });

  it("calls onClose after a successful submission", async () => {
    mockMutateAsync.mockResolvedValue({ id: "ledger-9" });
    const onClose = vi.fn();
    render(
      <CreateLedgerDialogContainer
        open={true}
        onClose={onClose}
        onCreated={vi.fn()}
      />,
    );

    fireEvent.change(
      screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
      { target: { value: "Budget" } },
    );
    fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("calls onCreated with the new ledger's id after a successful submission", async () => {
    mockMutateAsync.mockResolvedValue({ id: "ledger-9" });
    const onCreated = vi.fn();
    render(
      <CreateLedgerDialogContainer
        open={true}
        onClose={vi.fn()}
        onCreated={onCreated}
      />,
    );

    fireEvent.change(
      screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
      { target: { value: "Budget" } },
    );
    fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));

    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith("ledger-9");
    });
  });

  it("does not call onCreated when creating fails", async () => {
    mockMutateAsync.mockRejectedValue(new Error("Network error"));
    const onCreated = vi.fn();
    render(
      <CreateLedgerDialogContainer
        open={true}
        onClose={vi.fn()}
        onCreated={onCreated}
      />,
    );

    fireEvent.change(
      screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
      { target: { value: "Budget" } },
    );
    fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));

    await screen.findByText(CREATE_LEDGER_DIALOG_COPY.unclearError);
    expect(onCreated).not.toHaveBeenCalled();
  });

  describe("its record key", () => {
    function submit(name: string) {
      fireEvent.change(
        screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
        { target: { value: name } },
      );
      fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));
    }

    function sentKeys(): unknown[] {
      return mockMutateAsync.mock.calls.map(
        ([data]) => (data as { id: string }).id,
      );
    }

    it("is sent again with a retry after a failure", async () => {
      mockMutateAsync.mockRejectedValueOnce(new TypeError("Failed to fetch"));
      mockMutateAsync.mockResolvedValueOnce({ id: "ledger-9" });
      render(
        <CreateLedgerDialogContainer
          open={true}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />,
      );
      submit("Budget");
      await screen.findByText(CREATE_LEDGER_DIALOG_COPY.unclearError);
      fireEvent.click(
        screen.getByRole("button", {
          name: CREATE_LEDGER_DIALOG_COPY.retryButton,
        }),
      );
      await waitFor(() => {
        expect(mockMutateAsync).toHaveBeenCalledTimes(2);
      });
      const [first, second] = sentKeys();
      expect(second).toBe(first);
    });

    it("is new for the next ledger", async () => {
      mockMutateAsync.mockResolvedValue({ id: "ledger-9" });
      render(
        <CreateLedgerDialogContainer
          open={true}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />,
      );
      submit("Budget");
      await waitFor(() => {
        expect(mockMutateAsync).toHaveBeenCalledTimes(1);
      });
      submit("Savings");
      await waitFor(() => {
        expect(mockMutateAsync).toHaveBeenCalledTimes(2);
      });
      const [first, second] = sentKeys();
      expect(second).not.toBe(first);
    });
  });

  describe("closed after a failed create", () => {
    async function closeAfter(error: unknown) {
      mockMutateAsync.mockRejectedValueOnce(error);
      render(
        <CreateLedgerDialogContainer
          open={true}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />,
      );
      const invalidate = vi.spyOn(queryClient, "invalidateQueries");
      fireEvent.change(
        screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
        { target: { value: "Budget" } },
      );
      fireEvent.click(screen.getByText(CREATE_LEDGER_DIALOG_COPY.submitButton));
      await screen.findByRole("alert");
      fireEvent.click(
        screen.getByRole("button", {
          name: CREATE_LEDGER_DIALOG_COPY.cancelButton,
        }),
      );
      return invalidate;
    }

    it("refreshes the ledgers when the create may have been saved", async () => {
      const invalidate = await closeAfter(new TypeError("Failed to fetch"));
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ledgersQueryKey("test-uid"),
      });
    });

    it("leaves the ledgers alone after a refused create", async () => {
      const invalidate = await closeAfter(
        new RequestRefusedError(400, "refused"),
      );
      expect(invalidate).not.toHaveBeenCalled();
    });
  });
});
