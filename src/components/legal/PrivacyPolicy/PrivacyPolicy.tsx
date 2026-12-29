import { LegalDocument } from "@/components/legal/LegalDocument";
import { PRIVACY_POLICY_COPY } from "@/components/legal/PrivacyPolicy/PrivacyPolicy.copy";

export function PrivacyPolicy() {
  return (
    <LegalDocument
      lastUpdated={PRIVACY_POLICY_COPY.lastUpdated}
      sections={PRIVACY_POLICY_COPY.sections}
      summary={PRIVACY_POLICY_COPY.summary}
      title={PRIVACY_POLICY_COPY.title}
    />
  );
}
