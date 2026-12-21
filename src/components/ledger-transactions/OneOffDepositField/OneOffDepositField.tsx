"use client";

import { useId } from "react";

import { ONE_OFF_DEPOSIT_FIELD_COPY as COPY } from "@/components/ledger-transactions/OneOffDepositField/OneOffDepositField.copy";
import { Label } from "@/components/ui/label";

export interface OneOffDepositFieldProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/**
 * Marks a deposit one-off (#849), such as a bonus, gift or tax refund: it
 * funds goals as usual but stays out of the deposit rate behind their ETAs.
 * Only for a deposit for all goals; an earmark is already left out.
 */
export function OneOffDepositField({
  checked,
  onCheckedChange,
}: OneOffDepositFieldProps) {
  const inputId = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          aria-describedby={`${inputId}-hint`}
          className="size-4 accent-primary"
          onChange={(e) => {
            onCheckedChange(e.target.checked);
          }}
        />
        <Label htmlFor={inputId}>{COPY.label}</Label>
      </div>
      <p id={`${inputId}-hint`} className="text-xs text-muted-foreground">
        {COPY.hint}
      </p>
    </div>
  );
}
