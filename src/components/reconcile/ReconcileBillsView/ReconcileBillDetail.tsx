export interface ReconcileBillDetailProps {
  parts: (string | undefined)[];
}

/** Its details, on one line: such as "Dec 20 · Home · Thrift Checking". */
export function ReconcileBillDetail({ parts }: ReconcileBillDetailProps) {
  return (
    <p className="text-xs text-muted-foreground wrap-anywhere">
      {parts.filter((part) => part !== undefined).join(" · ")}
    </p>
  );
}
