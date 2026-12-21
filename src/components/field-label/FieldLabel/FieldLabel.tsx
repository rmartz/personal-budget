import { FIELD_LABEL_COPY } from "@/components/field-label/FieldLabel/FieldLabel.copy";
import { Label, type LabelProps } from "@/components/ui/label";

export interface FieldLabelProps extends LabelProps {
  /** Follow the label with a muted "(optional)" (#1084). */
  optional?: boolean;
}

/**
 * A form field's label. An optional field's label keeps its full strength and
 * is followed by "(optional)" in muted text; a required field has no marker.
 * This is the one place that marker is written.
 */
export function FieldLabel({
  children,
  optional = false,
  ...props
}: FieldLabelProps) {
  return (
    <Label {...props}>
      {children}
      {optional && (
        <span className="font-normal text-muted-foreground">
          {" "}
          ({FIELD_LABEL_COPY.optional})
        </span>
      )}
    </Label>
  );
}
