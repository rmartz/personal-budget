"use client";

import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface GoalFormFieldProps extends Omit<
  ComponentPropsWithoutRef<typeof Input>,
  "id" | "onChange"
> {
  id: string;
  label: string;
  /** Shown under the input, after any error, such as a warning about what was typed. */
  note?: ReactNode;
  error: string | undefined;
  onValueChange: (value: string) => void;
}

/** A labelled input in a goal form, with its validation error and any note under it. */
export function GoalFormField({
  id,
  label,
  note,
  error,
  onValueChange,
  "aria-describedby": describedBy,
  ...inputProps
}: GoalFormFieldProps) {
  const errorId = `${id}-error`;
  const describedByIds = [
    error !== undefined ? errorId : undefined,
    describedBy,
  ]
    .filter((describer) => describer !== undefined)
    .join(" ");

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      <Input
        {...inputProps}
        id={id}
        onChange={(e) => {
          onValueChange(e.target.value);
        }}
        aria-invalid={error !== undefined}
        aria-describedby={describedByIds === "" ? undefined : describedByIds}
      />
      {error !== undefined && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {note}
    </div>
  );
}
