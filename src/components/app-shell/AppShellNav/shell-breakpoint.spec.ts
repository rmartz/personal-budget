import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// The phone tab bar hides at Tailwind's `lg` (64rem). Toasts are raised above
// it below that width, so their offset must switch at the same breakpoint.
const SHELL_BREAKPOINT = "lg";
const SHELL_BREAKPOINT_WIDTH = "64rem";

function read(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

describe("the app shell breakpoint", () => {
  it("hides the phone tab bar at the shell breakpoint", () => {
    expect(
      read("src/components/app-shell/AppShellNav/AppShellNavMobile.tsx"),
    ).toContain(`${SHELL_BREAKPOINT}:hidden`);
  });

  it("swaps the headers and drops the tab bar padding at the shell breakpoint", () => {
    const shell = read("src/components/app-shell/AppShellNav/AppShellNav.tsx");
    for (const utility of ["flex", "hidden", "pb-0"]) {
      expect(shell).toContain(`${SHELL_BREAKPOINT}:${utility}`);
    }
  });

  it("lowers the toasts at the same width", () => {
    const css = read("src/app/globals.css");
    const toastRule =
      /@media \(width >= ([\d.]+rem)\) \{\s*:root \{\s*--toast-offset-bottom/.exec(
        css,
      );
    expect(toastRule?.[1]).toBe(SHELL_BREAKPOINT_WIDTH);
  });
});
