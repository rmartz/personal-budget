import { BILLS_NAME_COPY } from "@/components/bills/copy";
import { APP_SHORT_NAME } from "@/lib/app-name";

export const APP_SHELL_COPY = {
  avatarFallback: "?",
  brand: APP_SHORT_NAME,
  linkAccounts: "Accounts",
  linkAnnuities: "Annuities",
  linkBills: BILLS_NAME_COPY.full,
  linkDashboard: "Dashboard",
  linkGoals: "Goals",
  linkInvestments: "Investments",
  linkLedgers: "Ledgers",
  linkProfile: "Profile",
  linkReconcile: "Reconcile",
  menuButtonLabel: "Open navigation menu",
  mobileNavLabel: "Mobile navigation",
  moreLabel: "More",
  moreOverflowTitle: "More destinations",
} as const;
