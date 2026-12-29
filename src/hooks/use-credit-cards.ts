"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type {
  CreateCreditCardInput,
  CreditCardInput,
} from "@/lib/credit-cards/schema";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import {
  createCreditCard,
  deleteCreditCard,
  getCreditCards,
  updateCreditCard,
} from "@/services/credit-cards";

const NO_CARDS: CreditCard[] = [];

export function creditCardsQueryKey(uid: string) {
  return ["credit-cards", uid];
}

/** The user's credit cards. */
export function useCreditCards(uid: string) {
  const { data, error, fetchStatus, isPending, isRefetchError } = useQuery({
    queryKey: creditCardsQueryKey(uid),
    queryFn: () => getCreditCards(),
    enabled: uid.length > 0,
  });

  // Not react-query's own `isLoading`, which is false while a first load waits
  // for the network and would make "not loaded" look like "no cards". A failed
  // refetch isn't an `error`, because the cards loaded before it still show.
  return {
    creditCards: data ?? NO_CARDS,
    error: data === undefined ? (error ?? undefined) : undefined,
    isLoading: uid.length > 0 && isPending,
    /** A fetch is under way, or waiting for the network. */
    isFetching: fetchStatus !== "idle",
    /** Undefined until the cards load, to tell that apart from no cards. */
    loadedCards: data,
    /** The latest refetch failed, so the cards may be out of date. */
    refreshFailed: isRefetchError,
  };
}

/** A card to add at its dialog's `key`, or to rename by its `id`. */
type SaveCreditCard =
  | { id: string; input: CreditCardInput }
  | { input: CreateCreditCardInput; key: string };

/** Adds a card, or renames the one with `id`. Settles once the list is fresh. */
export function useSaveCreditCard(uid: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (save: SaveCreditCard) =>
      "id" in save
        ? updateCreditCard(save.id, save.input)
        : createCreditCard(save.input, save.key),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: creditCardsQueryKey(uid) }),
  });
}

/** Deletes a card and drops it from the list, then refreshes the list. */
export function useDeleteCreditCard(uid: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteCreditCard(id),
    onSuccess: (_result, id) => {
      // Drop it at once, in case the refetch fails.
      queryClient.setQueryData(
        creditCardsQueryKey(uid),
        (cards: CreditCard[] | undefined) =>
          cards?.filter((card) => card.id !== id),
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: creditCardsQueryKey(uid),
      });
    },
  });
}
