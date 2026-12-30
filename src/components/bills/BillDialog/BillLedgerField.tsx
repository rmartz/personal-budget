import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

/** The choice of a new Bill's Ledger, away from a Ledger's page. */
export interface BillLedgerChoice {
  /** Undefined until one is chosen. */
  ledgerId: string | undefined;
  ledgers: { id: string; name: string }[];
  onLedgerIdChange: (ledgerId: string) => void;
}

export interface BillLedgerFieldProps extends BillLedgerChoice {
  error: string | undefined;
  id: string;
}

/** The Ledger a new Bill goes on. A Bill can't move, so none is assumed. */
export function BillLedgerField({
  error,
  id,
  ledgerId,
  ledgers,
  onLedgerIdChange,
}: BillLedgerFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{COPY.ledgerLabel}</Label>
      <Select
        id={id}
        aria-describedby={error !== undefined ? errorId : undefined}
        aria-invalid={error !== undefined}
        value={ledgerId ?? ""}
        onChange={(e) => {
          onLedgerIdChange(e.target.value);
        }}
      >
        {ledgerId === undefined && (
          <option value="" disabled>
            {COPY.ledgerPlaceholder}
          </option>
        )}
        {ledgers.map((ledger) => (
          <option key={ledger.id} value={ledger.id}>
            {ledger.name}
          </option>
        ))}
      </Select>
      <NoteSlot>
        {error !== undefined && (
          <p id={errorId} role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </NoteSlot>
    </div>
  );
}
