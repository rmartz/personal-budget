import "./globals.css";

import type { Metadata } from "next";
import { Geist } from "next/font/google";

import { ROOT_LAYOUT_COPY } from "@/app/layout.copy";
import { Providers } from "@/app/providers";
import { Toaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: ROOT_LAYOUT_COPY.title,
  description: ROOT_LAYOUT_COPY.description,
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: Readonly<RootLayoutProps>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
        <Toaster
          mobileOffset={{ bottom: "var(--toast-offset-bottom)" }}
          offset={{ bottom: "var(--toast-offset-bottom)" }}
        />
      </body>
    </html>
  );
}
