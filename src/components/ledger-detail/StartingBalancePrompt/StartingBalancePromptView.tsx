"use client";

import { useState } from "react";

import { STARTING_BALANCE_PROMPT_COPY } from "@/components/ledger-detail/StartingBalancePrompt/StartingBalancePrompt.copy";
import { StartingBalanceFields } from "@/components/ledgers/StartingBalanceFields";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { StartingParts } from "@/lib/ledgers/starting-balance";

export interface StartingBalancePromptViewProps {
  ledgerId: string;
  /** Saves the starting balance through Edit ledger's path. */
  onSave: (parts: StartingParts) => Promise<void>;
}

/**
 * A new ledger's call to set its starting balance (#1104): a card that
 * opens Starting cash and Starting invested, both at $0, in a dialog.
 */
export function StartingBalancePromptView({
  ledgerId,
  onSave,
}: StartingBalancePromptViewProps) {
  const [open, setOpen] = useState(false);
  const [cash, setCash] = useState<number | undefined>(0);
  const [invested, setInvested] = useState<number | undefined>(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const handleOpenChange = (next: boolean) => {
    if (saving) return;
    setCash(0);
    setInvested(0);
    setError(undefined);
    setOpen(next);
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(undefined);
    try {
      await onSave({ cash: cash ?? 0, invested: invested ?? 0 });
      setOpen(false);
    } catch {
      setError(STARTING_BALANCE_PROMPT_COPY.saveError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="min-w-0 flex-1 basis-64">
        <h2 className="font-semibold">{STARTING_BALANCE_PROMPT_COPY.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {STARTING_BALANCE_PROMPT_COPY.description}
        </p>
      </div>
      <Button
        onClick={() => {
          handleOpenChange(true);
        }}
      >
        {STARTING_BALANCE_PROMPT_COPY.openButton}
      </Button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {STARTING_BALANCE_PROMPT_COPY.dialogTitle}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              void handleSubmit(e);
            }}
            noValidate
            className="flex flex-col gap-4"
          >
            <StartingBalanceFields
              idPrefix={`starting-prompt-${ledgerId}`}
              cash={cash}
              invested={invested}
              disabled={saving}
              hint={STARTING_BALANCE_PROMPT_COPY.description}
              onCashChange={setCash}
              onInvestedChange={setInvested}
            />
            {error !== undefined && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => {
                  handleOpenChange(false);
                }}
              >
                {STARTING_BALANCE_PROMPT_COPY.cancelButton}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? STARTING_BALANCE_PROMPT_COPY.savingButton
                  : STARTING_BALANCE_PROMPT_COPY.saveButton}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
