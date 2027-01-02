import { LegalDocument } from "@/components/legal/LegalDocument";
import { TERMS_OF_SERVICE_COPY } from "@/components/legal/TermsOfService/TermsOfService.copy";

export function TermsOfService() {
  return (
    <LegalDocument
      lastUpdated={TERMS_OF_SERVICE_COPY.lastUpdated}
      sections={TERMS_OF_SERVICE_COPY.sections}
      summary={TERMS_OF_SERVICE_COPY.summary}
      title={TERMS_OF_SERVICE_COPY.title}
    />
  );
}
