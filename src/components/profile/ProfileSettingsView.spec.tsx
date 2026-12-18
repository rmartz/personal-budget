import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PROFILE_SETTINGS_COPY } from "@/components/profile/copy";
import { ProfileSettingsView } from "@/components/profile/ProfileSettingsView";

afterEach(cleanup);

function makeProps(
  overrides: Partial<Parameters<typeof ProfileSettingsView>[0]> = {},
) {
  return {
    displayName: "Reed Martz",
    email: "reed@example.com",
    initials: "RM",
    onSignOut: vi.fn(),
    ...overrides,
  };
}

describe("ProfileSettingsView", () => {
  describe("renders the page header", () => {
    it("shows the Profile title", () => {
      render(<ProfileSettingsView {...makeProps()} />);
      expect(
        screen.getByRole("heading", {
          level: 1,
          name: PROFILE_SETTINGS_COPY.title,
        }),
      ).toBeDefined();
    });
  });

  describe("renders the identity row", () => {
    it("shows the user's display name", () => {
      render(
        <ProfileSettingsView {...makeProps({ displayName: "Jane Smith" })} />,
      );
      expect(screen.getByText("Jane Smith")).toBeDefined();
    });

    it("shows the user's email", () => {
      render(
        <ProfileSettingsView {...makeProps({ email: "jane@example.com" })} />,
      );
      expect(screen.getByText("jane@example.com")).toBeDefined();
    });

    it("shows the avatar initials", () => {
      render(<ProfileSettingsView {...makeProps({ initials: "JS" })} />);
      expect(screen.getByText("JS")).toBeDefined();
    });
  });

  it("has no buttons besides Sign Out", () => {
    render(<ProfileSettingsView {...makeProps()} />);
    expect(
      screen.getAllByRole("button").map((button) => button.textContent),
    ).toEqual([PROFILE_SETTINGS_COPY.signOutButton]);
  });

  describe("Sign out interaction", () => {
    it("calls onSignOut when Sign Out is clicked", () => {
      const onSignOut = vi.fn();
      render(<ProfileSettingsView {...makeProps({ onSignOut })} />);
      fireEvent.click(screen.getByText(PROFILE_SETTINGS_COPY.signOutButton));
      expect(onSignOut).toHaveBeenCalledOnce();
    });
  });
});
