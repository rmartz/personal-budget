import type { Metadata } from "next";

import { TERMS_OF_SERVICE_COPY, TermsOfService } from "@/components/legal";

export const metadata: Metadata = {
  title: TERMS_OF_SERVICE_COPY.metaTitle,
};

export default function TermsOfServicePage() {
  return <TermsOfService />;
}
