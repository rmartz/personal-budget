"use client";

import { useState } from "react";

import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface DateInputProps extends Omit<InputProps, "type" | "value"> {
  value: string;
  /** Shown while no date is chosen, such as "Select due date". */
  placeholder?: string;
}

/**
 * The browser's own date field, with a placeholder. A native date field
 * ignores `placeholder`, and Safari fills an empty one with today's date in
 * grey, which reads as filled in and disabled (#1340). So while it is empty
 * and out of focus its own text is hidden behind the placeholder. In focus it
 * is the native field, for typing or picking a date.
 */
export function DateInput({
  className,
  onBlur,
  placeholder,
  value,
  ...props
}: DateInputProps) {
  // A half-typed date also has an empty value: keep showing what was typed.
  const [isHalfTyped, setIsHalfTyped] = useState(false);
  const showsPlaceholder =
    placeholder !== undefined && value === "" && !isHalfTyped;

  return (
    <div className="group/date relative">
      <Input
        {...props}
        type="date"
        value={value}
        // Safari colours an empty date itself, so its text part is hidden
        // too; transparent text is for browsers without that part.
        // iOS sizes its own date control past the field's width and height,
        // so it is drawn as a plain field there.
        className={cn(
          "min-w-0 appearance-none",
          className,
          showsPlaceholder &&
            "not-focus:text-transparent not-focus:[&::-webkit-datetime-edit]:opacity-0",
        )}
        onBlur={(e) => {
          setIsHalfTyped(e.currentTarget.validity.badInput);
          onBlur?.(e);
        }}
      />
      {showsPlaceholder && (
        // Screen readers hear the native field as empty already.
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-base text-muted-foreground group-focus-within/date:hidden pointer-fine:text-sm"
        >
          {placeholder}
        </span>
      )}
    </div>
  );
}
