// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { downloadDataExport } from "@/services/data-export";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("URL", {
    createObjectURL: vi.fn(() => "blob:export"),
    revokeObjectURL: vi.fn(),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

describe("downloadDataExport", () => {
  it("requests the export from /api/export", async () => {
    fetchMock.mockResolvedValue(new Response("{}"));
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined,
    );
    await downloadDataExport();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/export");
  });

  it("downloads the response as a dated JSON file", async () => {
    fetchMock.mockResolvedValue(new Response("{}"));
    let downloadName = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadName = this.download;
    });
    await downloadDataExport();
    expect(downloadName).toMatch(
      /^personal-budget-export-\d{4}-\d{2}-\d{2}\.json$/,
    );
  });

  it("rejects when the request fails", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 401 }));
    await expect(downloadDataExport()).rejects.toThrow("401");
  });
});
