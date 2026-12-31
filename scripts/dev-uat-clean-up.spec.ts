import { describe, expect, it } from "vitest";

import { formatSize } from "./dev-uat-clean-up.mjs";

describe("formatSize", () => {
  it.each([
    [1, "1 MB"],
    [300 * 1024 ** 2, "300 MB"],
    [1.7 * 1024 ** 3, "1.7 GB"],
  ])("writes %d bytes as %s", (bytes, text) => {
    expect(formatSize(bytes)).toBe(text);
  });
});
