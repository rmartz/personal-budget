import { FIELD_LABEL_COPY } from "@/components/field-label/FieldLabel/FieldLabel.copy";
import { cn } from "@/lib/utils";

export interface FieldLegendProps extends React.ComponentPropsWithoutRef<"legend"> {
  /** Follow the legend with a muted "(optional)", as `FieldLabel` does. */
  optional?: boolean;
}

/**
 * The heading of a group of fields (a `fieldset`'s legend), styled like a
 * `FieldLabel`. When the whole group is optional the marker goes here once,
 * and the fields under it carry none.
 */
export function FieldLegend({
  children,
  className,
  optional = false,
  ...props
}: FieldLegendProps) {
  return (
    <legend
      className={cn(
        "text-sm leading-none font-medium text-foreground",
        className,
      )}
      {...props}
    >
      {children}
      {optional && (
        <span className="font-normal text-muted-foreground">
          {" "}
          ({FIELD_LABEL_COPY.optional})
        </span>
      )}
    </legend>
  );
}
