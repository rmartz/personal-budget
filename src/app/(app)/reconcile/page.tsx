"use client";

import { Suspense } from "react";

import { ReconcilePageContent } from "@/app/(app)/reconcile/ReconcilePageContent";

// ReconcilePageContent reads the URL, which needs a Suspense boundary above it.
export default function ReconcilePage() {
  return (
    <Suspense>
      <ReconcilePageContent />
    </Suspense>
  );
}
