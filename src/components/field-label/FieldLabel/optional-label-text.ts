import { FIELD_LABEL_COPY } from "@/components/field-label/FieldLabel/FieldLabel.copy";

/** The whole text `FieldLabel` shows for an optional field, as tests find it. */
export function optionalLabelText(label: string): string {
  return `${label} (${FIELD_LABEL_COPY.optional})`;
}
