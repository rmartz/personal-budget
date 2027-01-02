import { PublicHeader } from "@/components/home/PublicHeader";
import { LegalLinks } from "@/components/legal/LegalLinks";

export interface LegalLayoutProps {
  children: React.ReactNode;
}

// Read signed in or out, so the header leaves out its sign-in links. Its brand
// link leads home, or to the dashboard when signed in (src/middleware.ts).
export default function LegalLayout({ children }: LegalLayoutProps) {
  return (
    <>
      <PublicHeader hideNav />
      <main className="flex-1">{children}</main>
      <LegalLinks />
    </>
  );
}
