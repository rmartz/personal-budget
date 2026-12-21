import { goalPickerOptionOf } from "@/components/ledger-transactions/GoalPickerField";
import type { DepositGoalOption } from "@/components/ledgers/AddDepositDialog/AddDepositDialog";
import {
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { computeGoalProgress } from "@/lib/goal-progress";

/** The goals a deposit can be for (#981): the open ones, by priority. */
export function depositGoalOptionsOf(goals: FundedGoal[]): DepositGoalOption[] {
  return goals
    .filter(isGoalOpen)
    .sort((a, b) => a.priority - b.priority)
    .map((goal) => ({
      ...goalPickerOptionOf(goal),
      leftToFund: computeGoalProgress(goal).leftToFund,
    }));
}
