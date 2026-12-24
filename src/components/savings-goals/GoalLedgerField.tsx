"use client";

import { useId } from "react";

import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { GOAL_LEDGER_FIELD_COPY as COPY } from "@/components/savings-goals/copy";
import { GoalFieldWarning } from "@/components/savings-goals/GoalFieldWarning";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

/** A ledger a goal can belong to. */
export interface GoalLedgerOption {
  /**
   * The ledger's cash cap, which a goal's target is checked against. Required,
   * so a list of ledgers can't leave it out and lose the warning.
   */
  cashCap: number | undefined;
  id: string;
  name: string;
}

/**
 * Why a goal can't move: it has purchases, whose expenses stay in its
 * ledger, or a record in its ledger can't be read, so its funding can't be
 * worked out.
 */
export type GoalLedgerLock = "purchases" | "unreadable-ledger";

export interface GoalLedgerFieldProps {
  ledgers: GoalLedgerOption[];
  /** The ledger the goal is in now: picking another warns about the move. */
  currentLedgerId: string;
  value: string;
  onChange: (ledgerId: string) => void;
  /** Why the goal stays in its ledger, if it must. */
  lock?: GoalLedgerLock;
}

/** Picks the ledger a goal belongs to. */
export function GoalLedgerField({
  ledgers,
  currentLedgerId,
  value,
  onChange,
  lock,
}: GoalLedgerFieldProps) {
  const selectId = useId();
  const hintId = `${selectId}-hint`;
  const isLocked = lock !== undefined;
  const isMoving = !isLocked && value !== currentLedgerId;

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={selectId}>{COPY.label}</Label>
      <Select
        id={selectId}
        value={value}
        disabled={isLocked}
        aria-describedby={isLocked || isMoving ? hintId : undefined}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      >
        {ledgers.map((ledger) => (
          <option key={ledger.id} value={ledger.id}>
            {ledger.name}
          </option>
        ))}
      </Select>
      <NoteSlot>
        {lock !== undefined && (
          <p id={hintId} className="text-xs text-muted-foreground">
            {COPY.lockedHint[lock]}
          </p>
        )}
        {isMoving && (
          <GoalFieldWarning id={hintId}>{COPY.moveWarning}</GoalFieldWarning>
        )}
      </NoteSlot>
    </div>
  );
}
