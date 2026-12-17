import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DataBackupCard } from "@/components/profile/DataBackupCard";
import { DATA_BACKUP_COPY } from "@/components/profile/DataBackupCard.copy";

afterEach(cleanup);

function exportButton() {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: DATA_BACKUP_COPY.exportButton,
  });
}

describe("DataBackupCard", () => {
  it("calls onExport when the export button is clicked", () => {
    const onExport = vi.fn(() => Promise.resolve());
    render(<DataBackupCard onExport={onExport} />);
    fireEvent.click(exportButton());
    expect(onExport).toHaveBeenCalledOnce();
  });

  it("disables the button while the export downloads", () => {
    render(<DataBackupCard onExport={() => new Promise(() => undefined)} />);
    fireEvent.click(exportButton());
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: DATA_BACKUP_COPY.exporting,
      }).disabled,
    ).toBe(true);
  });

  it("shows an error when the export fails", async () => {
    render(
      <DataBackupCard onExport={() => Promise.reject(new Error("offline"))} />,
    );
    await act(async () => {
      fireEvent.click(exportButton());
      await Promise.resolve();
    });
    expect(screen.getByRole("alert").textContent).toBe(
      DATA_BACKUP_COPY.exportError,
    );
  });
});
