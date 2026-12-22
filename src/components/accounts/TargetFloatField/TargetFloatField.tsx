"use client";

import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { Input } from "@/components/ui/input";

export interface TargetFloatFieldProps {
  disabled?: boolean;
  error: string | undefined;
  id: string;
  onChange: (value: string) => void;
  value: string;
}

export function TargetFloatField({
  disabled = false,
  error,
  id,
  onChange,
  value,
}: TargetFloatFieldProps) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hintId, ...(error !== undefined ? [errorId] : [])].join(
    " ",
  );

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} optional>
        {TARGET_FLOAT_FIELD_COPY.label}
      </FieldLabel>
      {/* Text, because a number input reports a typo as blank. */}
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        value={value}
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        placeholder={TARGET_FLOAT_FIELD_COPY.placeholder}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy}
      />
      <p id={hintId} className="text-sm text-muted-foreground">
        {TARGET_FLOAT_FIELD_COPY.hint}
      </p>
      {error !== undefined && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
