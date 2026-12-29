/**
 * The active profile's Bills (#1291), on its Household ledger, with a Budget
 * with a cadence, which the engine funds but no UI edits yet, and on its Home
 * ledger. Every day is in the
 * month the seed runs, so the closed months' snapshots still hold, and the
 * Bills' payments are written by the app (`writeDueBills`) on its first
 * server read, never stored here.
 *
 * Node runs this file directly (through staging-profiles.ts): keep it free of
 * non-erasable TypeScript and of imports.
 */

/** A day of the month `month` (`YYYY-MM`), as `YYYY-MM-DD`. */
function dayOf(month: string, day: number): string {
  return `${month}-${String(day).padStart(2, "0")}`;
}

/** The month `offset` months after `month` (`YYYY-MM`). */
function monthAfter(month: string, offset: number): string {
  const [year = 0, monthNumber = 1] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
  return `${String(date.getUTCFullYear())}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function buildHouseholdLedger(month: string) {
  const first = dayOf(month, 1);
  // Created after the starting balance and before the paycheck, so each
  // record's opening comes from the first and its allowance from the second.
  const created = { createdAt: first, createdAtTime: `${first}T11:00:00.000Z` };
  return {
    ledger: { name: "Household" },
    transactions: {
      "tx-1": {
        type: "deposit",
        date: first,
        amount: 300,
        description: "Starting balance",
        createdAt: `${first}T10:00:00.000Z`,
        order: "V",
        kind: "oneOff",
      },
      // Too little for every allowance: Phone, due this month, collects its
      // $130.45, Groceries its $434.82, and Water only $14.73 of its $30
      // share. Nothing is left for next month.
      "tx-2": {
        type: "deposit",
        date: first,
        amount: 580,
        description: "Paycheck",
        createdAt: `${first}T12:00:00.000Z`,
        order: "l",
      },
    },
    goals: {
      // A $60 Bill due every 2 weeks from the 1st: 3 payments in any month of
      // 29 days or more. Its $70 set aside covers the buffer, so it collects
      // a steady $130.45 a month.
      phone: {
        name: "Phone",
        priority: 3,
        refills: true,
        ...created,
        cadence: { anchorOn: first, every: 2, unit: "week" },
        periodAmount: 60,
        openingAmount: 70,
        bill: { isFixed: true, nextDueOn: first },
      },
      // A $100 weekly Budget, engine only: no UI sets a cadence yet. Its
      // $125 set aside covers the 1.21-week buffer, so it collects $434.82.
      groceries: {
        name: "Groceries",
        priority: 1,
        refills: true,
        ...created,
        cadence: { anchorOn: first, every: 1, unit: "week" },
        periodAmount: 100,
        openingAmount: 125,
      },
      // A varying quarterly Bill, first due in two months: a third of its
      // $90 each month until then, funded after the Budgets.
      water: {
        name: "Water",
        priority: 2,
        refills: true,
        ...created,
        cadence: {
          anchorOn: dayOf(monthAfter(month, 2), 10),
          every: 3,
          unit: "month",
        },
        periodAmount: 90,
        bill: { nextDueOn: dayOf(monthAfter(month, 2), 10) },
      },
    },
  };
}

/**
 * The Home ledger: a fixed Bill paid from an account of its own, a varying
 * one, an infrequent one part funded, and one charged to a credit card.
 */
export function buildHomeLedger(month: string) {
  const first = dayOf(month, 1);
  const created = { createdAt: first, createdAtTime: `${first}T11:00:00.000Z` };
  const insuranceDue = dayOf(monthAfter(month, 3), 3);
  return {
    ledger: { name: "Home" },
    transactions: {
      // Covers what each Bill starts with: $1,800, $120, $400 and $40.
      "tx-1": {
        type: "deposit",
        date: first,
        amount: 2400,
        description: "Starting balance",
        createdAt: `${first}T10:00:00.000Z`,
        order: "V",
        kind: "oneOff",
      },
      "tx-2": {
        type: "deposit",
        date: first,
        amount: 2100,
        description: "Paycheck",
        createdAt: `${first}T12:00:00.000Z`,
        order: "l",
      },
    },
    goals: {
      rent: {
        name: "Rent",
        priority: 1,
        refills: true,
        ...created,
        cadence: { anchorOn: first, every: 1, unit: "month" },
        periodAmount: 1800,
        openingAmount: 1800,
        bill: {
          isFixed: true,
          nextDueOn: first,
          payingAccountId: "thrift-checking",
        },
      },
      electric: {
        name: "Electric Bill",
        priority: 2,
        refills: true,
        ...created,
        cadence: { anchorOn: dayOf(month, 20), every: 1, unit: "month" },
        periodAmount: 120,
        openingAmount: 120,
        bill: { nextDueOn: dayOf(month, 20) },
      },
      "car-insurance": {
        name: "Car Insurance",
        priority: 3,
        refills: true,
        ...created,
        cadence: { anchorOn: insuranceDue, every: 6, unit: "month" },
        periodAmount: 650,
        openingAmount: 400,
        bill: { isFixed: true, nextDueOn: insuranceDue },
      },
      gym: {
        name: "Gym Membership",
        priority: 4,
        refills: true,
        ...created,
        cadence: { anchorOn: dayOf(month, 5), every: 1, unit: "month" },
        periodAmount: 40,
        openingAmount: 40,
        bill: {
          cardId: "pursue-rewards",
          isFixed: true,
          nextDueOn: dayOf(month, 5),
        },
      },
    },
  };
}
