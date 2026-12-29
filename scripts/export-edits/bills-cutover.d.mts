interface Changes {
  /** The open months whose `expenseAmounts` were dropped. */
  clearedMonths: string[];
  removedExpenses: number;
}

export function editBillsCutover(
  exported: unknown,
): Changes & { edited: { data: Record<string, unknown> } };

/** Its `output` is the file it wrote. */
export function editFile(input: string): Changes & { output: string };
