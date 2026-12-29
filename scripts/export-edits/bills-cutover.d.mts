interface Changes {
  /** The open months whose `expenseAmounts` were dropped. */
  clearedMonths: string[];
  removedExpenses: number;
}

interface EditOptions {
  /** Accept a month that had ended but not closed. */
  allowOpen?: boolean;
}

export function editBillsCutover(
  exported: unknown,
  options?: EditOptions,
): Changes & { edited: { data: Record<string, unknown> } };

/** Its `output` is the file it wrote. */
export function editFile(
  input: string,
  options?: EditOptions,
): Changes & { output: string };
