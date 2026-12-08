import type { LedgerActivity } from "@/lib/ledgers/activity";

export interface Ledger {
  id: string;
  name: string;
  cashCap?: number;
  cashBalance: number;
  investmentBalance: number;
  goalsCount?: number;
  lastActivity?: LedgerActivity;
}

export interface CreateLedgerInput {
  name: string;
  cashCap?: number;
}

export interface UpdateLedgerInput {
  name?: string;
  cashCap?: number | null;
}
