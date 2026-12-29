import { useId } from "react";

import { ADD_BILL_DIALOG_COPY as COPY } from "@/components/bills/AddBillDialog/AddBillDialog.copy";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export interface BillLedgerFieldProps {
  ledgerId: string;
  ledgers: { id: string; name: string }[];
  onLedgerIdChange: (ledgerId: string) => void;
}

/** The Ledger a new Bill goes on, when it isn't added from a Ledger's page. */
export function BillLedgerField({
  ledgerId,
  ledgers,
  onLedgerIdChange,
}: BillLedgerFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{COPY.ledgerLabel}</Label>
      <Select
        id={id}
        value={ledgerId}
        onChange={(e) => {
          onLedgerIdChange(e.target.value);
        }}
      >
        {ledgers.map((ledger) => (
          <option key={ledger.id} value={ledger.id}>
            {ledger.name}
          </option>
        ))}
      </Select>
    </div>
  );
}
