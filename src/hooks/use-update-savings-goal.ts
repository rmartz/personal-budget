"use client";

import { useState } from "react";

import {
  editSavingsGoal,
  type EditSavingsGoalInput,
} from "@/services/goal-edit";
import { moveSavingsGoal } from "@/services/savings-goals";

export function useUpdateSavingsGoal(uid: string, ledgerId: string) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  /**
   * Saves a goal's name and target in place, as the goal page does
   * (`editSavingsGoal`): refused if the goal was deleted or moved meanwhile.
   */
  const editGoal = async (
    id: string,
    data: Omit<EditSavingsGoalInput, "ledgerId">,
  ): Promise<void> => {
    if (!uid || !ledgerId) {
      throw new Error("Cannot update goal: missing uid or ledgerId");
    }
    setIsSubmitting(true);
    try {
      await editSavingsGoal(uid, { id, ledgerId }, { ...data, ledgerId });
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Moves a goal or budget to where `order` (its group's ids, as the user
   * left them) puts it, in one write (`moveSavingsGoal`): refused if it was
   * closed, deleted or moved meanwhile, or its group's order changed.
   */
  const reorderGoal = async (
    goalId: string,
    order: readonly string[],
  ): Promise<void> => {
    if (!uid || !ledgerId) {
      throw new Error("Cannot reorder goal: missing uid or ledgerId");
    }
    setIsSubmitting(true);
    try {
      await moveSavingsGoal(uid, ledgerId, goalId, order);
    } finally {
      setIsSubmitting(false);
    }
  };

  return { editGoal, reorderGoal, isSubmitting };
}
