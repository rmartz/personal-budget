"use client";

import { useState } from "react";

import { newRecordKey } from "@/lib/firebase/record-key";

/**
 * The key a create dialog sends with every attempt to add its record, so a
 * retry after a lost response finds the record the first attempt wrote
 * instead of adding another (#985). Call `renew` once the record is added or
 * the dialog is closed, so the next record gets a key of its own.
 */
export function useRecordKey(): { key: string; renew: () => void } {
  const [key, setKey] = useState(newRecordKey);
  return {
    key,
    renew: () => {
      setKey(newRecordKey());
    },
  };
}
