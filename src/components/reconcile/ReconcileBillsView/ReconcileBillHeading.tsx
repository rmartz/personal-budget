import Link from "next/link";

import type { MonthBill } from "@/lib/reconciliation/month-bills";

/** A Bill's name, which opens its page unless the Bill was deleted. */
export function ReconcileBillName({
  bill: { billId, isBillDeleted, name },
}: {
  bill: MonthBill;
}) {
  return isBillDeleted ? (
    <span className="text-sm font-medium break-words">{name}</span>
  ) : (
    <Link
      href={`/bills/${billId}`}
      className="text-sm font-medium break-words hover:underline"
    >
      {name}
    </Link>
  );
}

/** Its details, on one line: such as "Dec 20 · Home · Thrift Checking". */
export function ReconcileBillDetail({
  parts,
}: {
  parts: (string | undefined)[];
}) {
  return (
    <p className="text-xs text-muted-foreground wrap-anywhere">
      {parts.filter((part) => part !== undefined).join(" · ")}
    </p>
  );
}
