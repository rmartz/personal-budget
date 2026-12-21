import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { AppShellNavView } from "@/components/app-shell/AppShellNav/AppShellNav";

const meta: Meta<typeof AppShellNavView> = {
  args: { hasAnnuities: true },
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
    ledgerTarget: { kind: "single", ledgerId: "abc123" },
    pathname: "/ledgers/abc123",
    children: placeholderChild,
  },
};

export const DesktopLedgersLoading: Story = {
  args: {
    ledgerTarget: { kind: "loading" },
    pathname: "/reconcile",
    children: placeholderChild,
  },
};

export const MobileLedgersLoading: Story = {
  args: {
    ledgerTarget: { kind: "loading" },
    pathname: "/reconcile",
    children: placeholderChild,
  },
  parameters: {
    viewport: { defaultViewport: "mobile1" },
  },
};

export const MobileSingleLedger: Story = {
  args: {
    ledgerTarget: { kind: "single", ledgerId: "abc123" },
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
    hasAnnuities: false,
    pathname: "/reconcile",
    children: placeholderChild,
  },
};
