"use client";

import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { Label } from "@/components/ui/label";

export interface BillFixedFieldProps {
  id: string;
  isFixed: boolean;
  onIsFixedChange: (isFixed: boolean) => void;
}

/** "Same every time": a fixed Bill's payments are never estimates. */
export function BillFixedField({
  id,
  isFixed,
  onIsFixedChange,
}: BillFixedFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="checkbox"
          checked={isFixed}
          aria-describedby={`${id}-hint`}
          className="size-4 accent-primary"
          onChange={(e) => {
            onIsFixedChange(e.target.checked);
          }}
        />
        <Label htmlFor={id}>{COPY.fixedLabel}</Label>
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {COPY.fixedHint}
      </p>
    </div>
  );
}
