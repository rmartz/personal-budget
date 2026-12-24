import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Dialog } from "@base-ui/react/dialog";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AlertDialogPopup } from "@/components/ui/alert-dialog";
import { DialogContent, DialogPopup } from "@/components/ui/dialog";

afterEach(cleanup);

// A vertically centred dialog re-centres as it grows, so a note appearing
// below a field moves that field while it is being typed in (#1217). ESLint
// ignores ui/, so this pins the top anchor.
const CENTRED = /(?:^|\s)(?:top-1\/2|-?translate-y-1\/2)(?:\s|$)/;

describe.each([
  [
    "DialogContent",
    () => (
      <Dialog.Root open>
        <DialogContent data-testid="popup" />
      </Dialog.Root>
    ),
  ],
  [
    "DialogPopup",
    () => (
      <Dialog.Root open>
        <Dialog.Portal>
          <DialogPopup data-testid="popup" />
        </Dialog.Portal>
      </Dialog.Root>
    ),
  ],
  [
    "AlertDialogPopup",
    () => (
      <AlertDialog.Root open>
        <AlertDialog.Portal>
          <AlertDialogPopup data-testid="popup" />
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ),
  ],
])("%s", (_name, renderDialog) => {
  it("is anchored to the top of the screen, not centred", () => {
    render(renderDialog());
    expect(CENTRED.test(screen.getByTestId("popup").className)).toBe(false);
  });
});
