import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { EDIT_LEDGER_DIALOG_COPY } from "@/components/ledgers/copy";
import { EditLedgerDialog } from "@/components/ledgers/EditLedgerDialog";
import type { StartingParts } from "@/lib/ledgers/starting-balance";

afterEach(cleanup);

/** Opens the dialog with a loader that gives `parts`. */
function renderOpen(parts: StartingParts | undefined) {
  const onSave = vi.fn().mockResolvedValue(undefined);
  const load = vi.fn(() => Promise.resolve(parts));
  render(
    <EditLedgerDialog
      ledgerId="ledger-1"
      initialName="Travel"
      initialCashCap={undefined}
      loadStarting={load}
      onSave={onSave}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: `${EDIT_LEDGER_DIALOG_COPY.editButton} Travel`,
    }),
  );
  return { load, onSave };
}

function findField(label: string) {
  return screen.findByLabelText<HTMLInputElement>(label);
}

function save() {
  fireEvent.click(
    screen.getByRole("button", { name: EDIT_LEDGER_DIALOG_COPY.saveButton }),
  );
}

describe("EditLedgerDialog — starting balance", () => {
  it("shows its loaded parts while it can change", async () => {
    renderOpen({ cash: 500, invested: 2000 });
    const cash = await findField(
      optionalLabelText(EDIT_LEDGER_DIALOG_COPY.startingCashLabel),
    );
    const invested = await findField(
      optionalLabelText(EDIT_LEDGER_DIALOG_COPY.startingInvestedLabel),
    );
    expect([cash.value, invested.value]).toEqual(["500.00", "2,000.00"]);
  });

  it("hides both fields once it can't", async () => {
    const { load } = renderOpen(undefined);
    await waitFor(() => {
      expect(load).toHaveBeenCalled();
    });
    expect(
      screen.queryByLabelText(
        optionalLabelText(EDIT_LEDGER_DIALOG_COPY.startingCashLabel),
      ),
    ).toBeNull();
  });

  it("saves changed parts", async () => {
    const { onSave } = renderOpen({ cash: 500, invested: 2000 });
    const cash = await findField(
      optionalLabelText(EDIT_LEDGER_DIALOG_COPY.startingCashLabel),
    );
    fireEvent.change(cash, { target: { value: "750" } });
    fireEvent.blur(cash);
    save();
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("ledger-1", {
        name: "Travel",
        cashCap: null,
        startingCash: 750,
        startingInvested: 2000,
      });
    });
  });

  it("leaves it out of a save that didn't change it", async () => {
    const { onSave } = renderOpen({ cash: 500, invested: 2000 });
    await findField(
      optionalLabelText(EDIT_LEDGER_DIALOG_COPY.startingCashLabel),
    );
    save();
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("ledger-1", {
        name: "Travel",
        cashCap: null,
      });
    });
  });
});
