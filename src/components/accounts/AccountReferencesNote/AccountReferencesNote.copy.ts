import { BILLS_NAME_COPY } from "@/components/bills/copy";

export const ACCOUNT_REFERENCES_NOTE_COPY = {
  billsHeading: BILLS_NAME_COPY.full,
  cardsHeading: "Credit cards",
  notLoaded:
    "Anything paid from this Account or held in it will move to another Account.",
  payingIntro:
    "These use this Account. They will be paid from your Primary account instead:",
  reserveIntro:
    "Pending charges on these Credit cards will be held in another Account instead:",
} as const;
