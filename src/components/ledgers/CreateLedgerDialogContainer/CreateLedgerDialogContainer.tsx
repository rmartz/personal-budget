"use client";

import { useQueryClient } from "@tanstack/react-query";

import { CreateLedgerDialog } from "@/components/ledgers/CreateLedgerDialog";
import { useAuth } from "@/hooks/use-auth";
import { useCreateLedger } from "@/hooks/use-create-ledger";
import { useIdempotentCreate } from "@/hooks/use-idempotent-create";
import { invalidateLedgers } from "@/hooks/use-ledgers";
import type { CreateLedgerInput } from "@/lib/types";

export interface CreateLedgerDialogContainerProps {
  open: boolean;
  onClose: () => void;
  onCreated: (ledgerId: string) => void;
}

export function CreateLedgerDialogContainer({
  open,
  onClose,
  onCreated,
}: CreateLedgerDialogContainerProps) {
  const { user } = useAuth();
  const uid = user?.uid ?? "";
  const queryClient = useQueryClient();
  const { mutateAsync, isPending } = useCreateLedger(uid);
  const { close, create, mustRetry } = useIdempotentCreate({
    refresh: () => void invalidateLedgers(queryClient, uid),
    send: mutateAsync,
  });

  const handleSubmit = async (data: CreateLedgerInput): Promise<void> => {
    const ledger = await create((id) => ({ ...data, id }));
    onCreated(ledger.id);
  };

  const handleClose = () => {
    close();
    onClose();
  };

  return (
    <CreateLedgerDialog
      open={open}
      onSubmit={handleSubmit}
      onClose={handleClose}
      isSubmitting={isPending}
      mustRetry={mustRetry}
    />
  );
}
