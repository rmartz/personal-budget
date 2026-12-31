import type { LedgerDetailViewProps } from "@/components/ledger-detail/LedgerDetailView";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import type {
  FundedBudget,
  FundedGoal,
} from "@/lib/firebase/schema/savings-goals";

/** Mock data shared by the LedgerDetailView story files. */
export const mockLedger = {
  id: "ledger-1",
  name: "Everyday Spending",
  cashBalance: 3200,
  investmentBalance: 1800,
  cashCap: 5000,
  goalsCount: 2,
};

export const mockTransactions: BudgetLedgerTransaction[] = [
  {
    id: "tx-1",
    ledgerId: "ledger-1",
    date: "2026-05-01",
    description: "Groceries",
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    order: "V",
    amount: 120,
    type: BudgetLedgerTransactionType.Expense,
  },
  {
    id: "tx-2",
    ledgerId: "ledger-1",
    date: "2026-05-10",
    description: "Paycheck",
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    order: "V",
    amount: 3000,
    type: BudgetLedgerTransactionType.Deposit,
  },
];

export const mockGoal: FundedGoal = {
  id: "goal-1",
  ledgerId: "ledger-1",
  name: "Emergency Fund",
  targetAmount: 10000,
  fundedAmount: 3200,
  owedAmount: 0,
  priority: 1,
  purchases: [],
  closedPeriods: [],
};

const mockGoals: FundedGoal[] = [
  mockGoal,
  {
    id: "goal-2",
    ledgerId: "ledger-1",
    name: "Vacation",
    targetAmount: 2000,
    fundedAmount: 500,
    owedAmount: 0,
    priority: 2,
    purchases: [],
    closedPeriods: [],
  },
];

/** A budget with every note its row shows: carried over, cap, monthly. */
export const mockBudget: FundedBudget = {
  id: "budget-1",
  ledgerId: "ledger-1",
  name: "Eating Out",
  refills: true,
  monthlyAmount: 60,
  targetAmount: 40,
  fundedAmount: 100,
  owedAmount: 0,
  priority: 3,
  purchases: [],
  closedPeriods: [],
};

/** A Bill collecting for next month, which its row notes under its amount. */
export const mockBill: FundedBudget = {
  id: "bill-1",
  ledgerId: "ledger-1",
  name: "Phone",
  refills: true,
  bill: { isFixed: true, nextDueOn: "2100-01-15" },
  cadence: { anchorOn: "2100-01-15", every: 1, unit: "month" },
  periodAmount: 60,
  // The month after `postedThrough` below.
  collected: [{ amount: 60, month: "2100-01" }],
  fundedAmount: 60,
  owedAmount: 0,
  priority: 4,
  purchases: [],
  closedPeriods: [],
};

export const mockBills: LedgerDetailViewProps["bills"] = {
  accounts: [],
  cards: [],
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onAdd: () => {},
  onEdit: () => Promise.resolve(),
};

export const ledgerDetailStoryArgs: LedgerDetailViewProps = {
  ledger: mockLedger,
  transactions: mockTransactions,
  // Every transaction here has posted.
  postedThrough: "2099-12-31",
  savingsGoals: mockGoals,
  budgets: [],
  ledgerState: "ready",
  transactionsState: "ready",
  goalsState: "ready",
  onSaveLedger: () => Promise.resolve(),
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onAddExpense: () => {},
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onAddDeposit: () => {},
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onAddBudget: () => {},
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onAddGoal: () => {},
  onEditBudget: () => Promise.resolve(),
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onDeleteTransaction: () => {},
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onEditTransaction: () => {},
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onDeleteGoal: () => {},
  onEditGoal: () => Promise.resolve(),
  onReorderGoal: () => Promise.resolve(),
};
