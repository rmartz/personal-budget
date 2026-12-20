"use client";

import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { InfoTooltip } from "@/components/info-tooltip";
import { Input } from "@/components/ui/input";

export interface TargetFloatFieldProps {
  error: string | undefined;
  hint?: string;
  id: string;
  onChange: (value: string) => void;
  value: string;
}

export function TargetFloatField({
  error,
  hint,
  id,
  onChange,
  value,
}: TargetFloatFieldProps) {
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [
    ...(hint !== undefined ? [hintId] : []),
    ...(error !== undefined ? [errorId] : []),
  ].join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      {/* Not a <label>: the text is a button that opens the explanation. */}
      <InfoTooltip
        className="self-start text-sm leading-none font-medium"
        label={TARGET_FLOAT_FIELD_COPY.explanation}
      >
        <span id={labelId}>{TARGET_FLOAT_FIELD_COPY.label}</span>
      </InfoTooltip>
      {/* Text, because a number input reports a typo as blank. */}
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        placeholder={TARGET_FLOAT_FIELD_COPY.placeholder}
        aria-invalid={error !== undefined}
        aria-labelledby={labelId}
        aria-describedby={describedBy === "" ? undefined : describedBy}
      />
      {hint !== undefined && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error !== undefined && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
