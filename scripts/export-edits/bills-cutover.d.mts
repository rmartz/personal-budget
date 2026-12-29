interface Changes {
  /** The open months whose `expenseAmounts` were dropped. */
  clearedMonths: string[];
  removedExpenses: number;
}

export function editBillsCutover(
  exported: unknown,
): Changes & { edited: { data: Record<string, unknown> } };

export function editFile(input: string, output: string): Changes;
