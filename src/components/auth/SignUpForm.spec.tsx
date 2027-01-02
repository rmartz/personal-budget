import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOOGLE_SIGN_IN_COPY } from "@/components/auth/GoogleSignIn.copy";
import { SignUpFormView } from "@/components/auth/SignUpForm";
import { SIGN_UP_FORM_COPY } from "@/components/auth/SignUpForm.copy";
import { PRIVACY_POLICY_COPY, TERMS_OF_SERVICE_COPY } from "@/components/legal";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

afterEach(cleanup);

describe("SignUpFormView", () => {
  describe("Google sign-in", () => {
    it("calls onGoogleSignIn when the Google button is clicked", () => {
      const onGoogleSignIn = vi.fn();
      render(
        <SignUpFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={onGoogleSignIn}
        />,
      );
      fireEvent.click(
        screen.getByRole("button", { name: GOOGLE_SIGN_IN_COPY.button }),
      );
      expect(onGoogleSignIn).toHaveBeenCalledOnce();
    });
  });

  describe("default state", () => {
    it("renders the form title", () => {
      render(
        <SignUpFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      expect(screen.getByText(SIGN_UP_FORM_COPY.title)).toBeDefined();
    });

    it("renders the submit button with create account label", () => {
      render(
        <SignUpFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      expect(screen.getByText(SIGN_UP_FORM_COPY.submitButton)).toBeDefined();
    });

    it.each([
      [TERMS_OF_SERVICE_COPY.title, "/terms"],
      [PRIVACY_POLICY_COPY.title, "/privacy"],
    ])("links the %s in a new tab, keeping what was typed", (name, href) => {
      render(
        <SignUpFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      const link = screen.getByRole("link", { name });
      expect(link.getAttribute("href")).toBe(href);
      expect(link.getAttribute("target")).toBe("_blank");
    });

    it("renders the sign-in link", () => {
      render(
        <SignUpFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      expect(screen.getByText(SIGN_UP_FORM_COPY.signInLink)).toBeDefined();
    });
  });

  describe("loading state", () => {
    it("renders the loading button label", () => {
      render(
        <SignUpFormView
          isLoading={true}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      expect(screen.getByText(SIGN_UP_FORM_COPY.loadingButton)).toBeDefined();
    });

    it("disables the Google button", () => {
      render(
        <SignUpFormView
          isLoading={true}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      expect(
        screen
          .getByRole("button", { name: GOOGLE_SIGN_IN_COPY.button })
          .hasAttribute("disabled"),
      ).toBe(true);
    });
  });

  describe("error state", () => {
    it("renders the firebase error message", () => {
      const errorMessage = "An account with this email already exists.";
      render(
        <SignUpFormView
          isLoading={false}
          error={errorMessage}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      expect(screen.getByText(errorMessage)).toBeDefined();
    });
  });

  describe("validation", () => {
    it("shows email required error when email is empty on submit", () => {
      render(
        <SignUpFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      fireEvent.submit(
        screen.getByText(SIGN_UP_FORM_COPY.submitButton).closest("form")!,
      );
      expect(
        screen.getByText(
          FORM_ERRORS_COPY.requiredField({
            field: SIGN_UP_FORM_COPY.emailLabel,
          }),
        ),
      ).toBeDefined();
    });

    it("shows password too short error when password is fewer than 8 characters", () => {
      render(
        <SignUpFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      fireEvent.change(
        screen.getByPlaceholderText(SIGN_UP_FORM_COPY.emailPlaceholder),
        { target: { value: "user@example.com" } },
      );
      fireEvent.change(screen.getByLabelText(SIGN_UP_FORM_COPY.passwordLabel), {
        target: { value: "short" },
      });
      fireEvent.submit(
        screen
          .getByPlaceholderText(SIGN_UP_FORM_COPY.emailPlaceholder)
          .closest("form")!,
      );
      expect(
        screen.getByText(SIGN_UP_FORM_COPY.errorPasswordTooShort),
      ).toBeDefined();
    });

    it("shows password mismatch error when passwords do not match", () => {
      render(
        <SignUpFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      fireEvent.change(
        screen.getByPlaceholderText(SIGN_UP_FORM_COPY.emailPlaceholder),
        { target: { value: "user@example.com" } },
      );
      fireEvent.change(screen.getByLabelText(SIGN_UP_FORM_COPY.passwordLabel), {
        target: { value: "password123" },
      });
      fireEvent.change(
        screen.getByLabelText(SIGN_UP_FORM_COPY.confirmPasswordLabel),
        {
          target: { value: "different123" },
        },
      );
      fireEvent.submit(
        screen
          .getByPlaceholderText(SIGN_UP_FORM_COPY.emailPlaceholder)
          .closest("form")!,
      );
      expect(
        screen.getByText(SIGN_UP_FORM_COPY.errorPasswordMismatch),
      ).toBeDefined();
    });

    it("does not call onSubmit when validation fails", () => {
      const onSubmit = vi.fn();
      render(
        <SignUpFormView
          isLoading={false}
          error={undefined}
          onSubmit={onSubmit}
          onGoogleSignIn={vi.fn()}
        />,
      );
      fireEvent.submit(
        screen.getByText(SIGN_UP_FORM_COPY.submitButton).closest("form")!,
      );
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("calls onSubmit with email and password when form is valid", () => {
      const onSubmit = vi.fn();
      render(
        <SignUpFormView
          isLoading={false}
          error={undefined}
          onSubmit={onSubmit}
          onGoogleSignIn={vi.fn()}
        />,
      );
      fireEvent.change(
        screen.getByPlaceholderText(SIGN_UP_FORM_COPY.emailPlaceholder),
        { target: { value: "user@example.com" } },
      );
      fireEvent.change(screen.getByLabelText(SIGN_UP_FORM_COPY.passwordLabel), {
        target: { value: "password123" },
      });
      fireEvent.change(
        screen.getByLabelText(SIGN_UP_FORM_COPY.confirmPasswordLabel),
        {
          target: { value: "password123" },
        },
      );
      fireEvent.submit(
        screen
          .getByPlaceholderText(SIGN_UP_FORM_COPY.emailPlaceholder)
          .closest("form")!,
      );
      expect(onSubmit).toHaveBeenCalledWith("user@example.com", "password123");
    });
  });
});
