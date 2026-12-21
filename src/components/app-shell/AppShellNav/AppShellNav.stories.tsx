import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AppShellNavView } from "@/components/app-shell/AppShellNav/AppShellNav";

const meta: Meta<typeof AppShellNavView> = {
  args: {
    nav: { hasAnnuities: true, kind: "ready", ledger: { kind: "list" } },
  },
  component: AppShellNavView,
  title: "App Shell/AppShellNav",
  parameters: {
    layout: "fullscreen",
  },
};

export default meta;
type Story = StoryObj<typeof AppShellNavView>;

const placeholderChild = (
  <div className="mx-auto max-w-4xl px-4 py-8 text-sm text-muted-foreground">
    Placeholder page content lives here.
  </div>
);

export const DesktopDashboardActive: Story = {
  args: {
    pathname: "/dashboard",
    children: placeholderChild,
  },
};

export const MobileDashboardActive: Story = {
  args: {
    pathname: "/dashboard",
    children: placeholderChild,
  },
  parameters: {
    viewport: { defaultViewport: "mobile1" },
  },
};

export const DesktopReconcileActive: Story = {
  args: {
    pathname: "/reconcile",
    children: placeholderChild,
  },
  parameters: {
    viewport: { defaultViewport: "responsive" },
  },
};

export const DesktopLedgersActive: Story = {
  args: {
    pathname: "/ledgers",
    children: placeholderChild,
  },
};

export const DesktopLedgerDetail: Story = {
  args: {
    pathname: "/ledgers/abc123",
    children: placeholderChild,
  },
};

export const DesktopSingleLedger: Story = {
  args: {
    nav: {
      hasAnnuities: true,
      kind: "ready",
      ledger: { kind: "single", ledgerId: "abc123" },
    },
    pathname: "/ledgers/abc123",
    children: placeholderChild,
  },
};

export const DesktopLoading: Story = {
  args: {
    nav: { kind: "loading" },
    pathname: "/reconcile",
    children: placeholderChild,
  },
};

export const MobileLoading: Story = {
  args: {
    nav: { kind: "loading" },
    pathname: "/reconcile",
    children: placeholderChild,
  },
  parameters: {
    viewport: { defaultViewport: "mobile1" },
  },
};

export const MobileSingleLedger: Story = {
  args: {
    nav: {
      hasAnnuities: true,
      kind: "ready",
      ledger: { kind: "single", ledgerId: "abc123" },
    },
    pathname: "/ledgers/abc123",
    children: placeholderChild,
  },
  parameters: {
    viewport: { defaultViewport: "mobile1" },
  },
};

export const Mobile: Story = {
  args: {
    pathname: "/reconcile",
    children: placeholderChild,
  },
  parameters: {
    viewport: { defaultViewport: "mobile1" },
  },
};

/** A portrait tablet, below the desktop header's 1024px, gets the phone tab bar. */
export const TabletPortrait: Story = {
  args: {
    pathname: "/reconcile",
    children: placeholderChild,
  },
  globals: { viewport: { value: "tablet820" } },
  parameters: {
    viewport: {
      options: {
        tablet820: {
          name: "Tablet (820px)",
          styles: { height: "1180px", width: "820px" },
          type: "tablet",
        },
      },
    },
  },
};

export const DesktopProfileActive: Story = {
  args: {
    avatarInitials: "JD",
    pathname: "/profile",
    children: placeholderChild,
  },
};

export const MobileProfileActive: Story = {
  args: {
    avatarInitials: "JD",
    pathname: "/profile",
    children: placeholderChild,
  },
  parameters: {
    viewport: { defaultViewport: "mobile1" },
  },
};

export const MobileMoreActive: Story = {
  args: {
    pathname: "/accounts",
    children: placeholderChild,
  },
  parameters: {
    viewport: { defaultViewport: "mobile1" },
  },
};

export const DesktopNoAnnuities: Story = {
  args: {
    nav: { hasAnnuities: false, kind: "ready", ledger: { kind: "list" } },
    pathname: "/reconcile",
    children: placeholderChild,
  },
};
