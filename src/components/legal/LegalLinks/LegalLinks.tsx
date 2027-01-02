import Link from "next/link";

import { LEGAL_LINKS_COPY } from "@/components/legal/LegalLinks/LegalLinks.copy";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal-paths";

const LINKS = [
  { href: PRIVACY_PATH, label: LEGAL_LINKS_COPY.privacy },
  { href: TERMS_PATH, label: LEGAL_LINKS_COPY.terms },
];

export interface LegalLinksProps {
  /** For a page with a form, where leaving would lose what was typed. */
  openInNewTab?: boolean;
}

/**
 * One quiet line of links to the privacy policy and terms: the footer of the
 * public pages, and the end of the Profile page for a signed-in user.
 */
export function LegalLinks({ openInNewTab = false }: LegalLinksProps) {
  return (
    <footer className="flex justify-center gap-4 px-4 py-3 text-xs text-muted-foreground">
      {LINKS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          prefetch={false}
          target={openInNewTab ? "_blank" : undefined}
          className="py-1 underline-offset-4 hover:underline"
        >
          {label}
        </Link>
      ))}
    </footer>
  );
}
