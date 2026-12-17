import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { componentFolderAllowlist } from "./component-folder-allowlist.ts";

const repoRoot = path.join(import.meta.dirname, "..");

describe("componentFolderAllowlist", () => {
  it("lists only component files still at their flat path", () => {
    const gone = componentFolderAllowlist.filter(
      (entry) => !existsSync(path.join(repoRoot, entry)),
    );
    // A component that moved into its folder, or was deleted, leaves its
    // entry behind: delete it.
    expect(gone).toEqual([]);
  });

  it("is sorted with no duplicates", () => {
    const sorted = [...new Set(componentFolderAllowlist)].sort();
    expect(componentFolderAllowlist).toEqual(sorted);
  });
});
