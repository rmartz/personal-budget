"use client";

import { useId } from "react";

import { CARD_PAYMENT_COPY } from "@/components/credit-cards/copy";
import { CREDIT_CARD_DIALOG_COPY as COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { Select } from "@/components/ui/select";
import { DUE_DAY_MAX, DUE_DAY_MIN } from "@/lib/firebase/schema/credit-cards";

const DAYS = Array.from(
  { length: DUE_DAY_MAX - DUE_DAY_MIN + 1 },
  (_, i) => DUE_DAY_MIN + i,
);

export interface CardDueDaySelectProps {
  disabled?: boolean;
  /** Undefined for none. */
  dueDay: number | undefined;
  onDueDayChange: (dueDay: number | undefined) => void;
}

/** The day of the month the card's statement is due, or none. */
export function CardDueDaySelect({
  disabled = false,
  dueDay,
  onDueDayChange,
}: CardDueDaySelectProps) {
  const selectId = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={selectId} optional>
        {COPY.dueDayLabel}
      </FieldLabel>
      <Select
        id={selectId}
        disabled={disabled}
        value={dueDay === undefined ? "" : String(dueDay)}
        // Unset, it shows its default as muted placeholder text (#1084).
        className={dueDay === undefined ? "text-muted-foreground" : undefined}
        onChange={(e) => {
          onDueDayChange(
            e.target.value === "" ? undefined : Number(e.target.value),
          );
        }}
      >
        <option value="" className="text-muted-foreground">
          {COPY.noDueDay}
        </option>
        {DAYS.map((day) => (
          <option key={day} value={day} className="text-foreground">
            {CARD_PAYMENT_COPY.dueDayOption({ day })}
          </option>
        ))}
      </Select>
    </div>
  );
}
