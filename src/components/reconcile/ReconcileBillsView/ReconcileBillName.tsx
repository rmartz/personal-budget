import Link from "next/link";

import type { MonthBill } from "@/lib/reconciliation/month-bills";
import { cn } from "@/lib/utils";

export interface ReconcileBillNameProps {
  bill: MonthBill;
}

/**
 * A Bill's name, which opens its page unless the Bill was deleted. It is
 * muted once all it pays in the month is marked paid.
 */
export function ReconcileBillName({
  bill: { billId, isBillDeleted, name, payments },
}: ReconcileBillNameProps) {
  const className = cn(
    "text-sm font-medium break-words",
    payments.every(({ isPaid }) => isPaid) && "text-muted-foreground",
  );
  return isBillDeleted ? (
    <span className={className}>{name}</span>
  ) : (
    <Link
      href={`/bills/${billId}`}
      className={cn(className, "hover:underline")}
    >
      {name}
    </Link>
  );
}
