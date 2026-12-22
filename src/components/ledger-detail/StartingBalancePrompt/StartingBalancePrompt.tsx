"use client";

import { useEffect, useRef, useState } from "react";

import { StartingBalancePromptView } from "@/components/ledger-detail/StartingBalancePrompt/StartingBalancePromptView";
import type { StartingParts } from "@/lib/ledgers/starting-balance";
import type { Ledger, UpdateLedgerInput } from "@/lib/types";

export interface StartingBalancePromptProps {
  ledger: Ledger;
  /**
   * The ledger has no transactions, read in full: so no starting balance
   * either. Until it is true the prompt stays hidden.
   */
  isEmpty: boolean;
  /**
   * Edit ledger's loader (#849): parts while the starting balance can still
   * change, so while the ledger's creation month is open; undefined after.
   */
  onLoadStarting: (
    ledger: Pick<Ledger, "createdOn" | "id">,
  ) => Promise<StartingParts | undefined>;
  onSaveLedger: (id: string, data: UpdateLedgerInput) => Promise<void>;
}

/**
 * "Set your starting balance" (#1104), shown on a ledger with no starting
 * balance and no transactions while the month it was created in is open,
 * the window in which Edit ledger can set one. It saves through Edit
 * ledger's path. A load that fails leaves it hidden. Once a starting
 * balance or any transaction is saved, `isEmpty` turns false and it goes.
 */
export function StartingBalancePrompt({
  ledger,
  isEmpty,
  onLoadStarting,
  onSaveLedger,
}: StartingBalancePromptProps) {
  const [canSet, setCanSet] = useState(false);
  // The loader and the ledger may be new objects on every render: only the
  // ledger's id and creation day, all the loader reads, and whether it is
  // empty decide when to ask again.
  const load = useRef(onLoadStarting);
  useEffect(() => {
    load.current = onLoadStarting;
  });

  const { createdOn, id } = ledger;
  useEffect(() => {
    if (!isEmpty) return;
    let current = true;
    const check = async () => {
      setCanSet(false);
      try {
        const parts = await load.current({ createdOn, id });
        if (current) setCanSet(parts !== undefined);
      } catch {
        // Hidden: Edit ledger still offers it if the month is open.
      }
    };
    void check();
    return () => {
      current = false;
    };
  }, [isEmpty, createdOn, id]);

  return isEmpty && canSet ? (
    <StartingBalancePromptView
      ledgerId={ledger.id}
      onSave={({ cash, invested }) =>
        onSaveLedger(ledger.id, {
          startingCash: cash,
          startingInvested: invested,
        })
      }
    />
  ) : null;
}
