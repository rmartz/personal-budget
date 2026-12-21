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
  /** Shown beside the label, such as a warning about what was typed. */
  labelAddon?: ReactNode;
  error: string | undefined;
  onValueChange: (value: string) => void;
}

/** A labelled input in a goal form, with its validation error under it. */
export function GoalFormField({
  id,
  label,
  labelAddon,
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
      <div className="flex items-center gap-1">
        <Label htmlFor={id}>{label}</Label>
        {labelAddon}
      </div>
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
    </div>
  );
}
