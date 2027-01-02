import type { Metadata } from "next";

import { PRIVACY_POLICY_COPY, PrivacyPolicy } from "@/components/legal";

export const metadata: Metadata = {
  title: PRIVACY_POLICY_COPY.metaTitle,
};

export default function PrivacyPolicyPage() {
  return <PrivacyPolicy />;
}
