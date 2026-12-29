import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOOGLE_SIGN_IN_COPY } from "@/components/auth/GoogleSignIn.copy";
import { SignInFormView } from "@/components/auth/SignInForm";
import { SIGN_IN_FORM_COPY } from "@/components/auth/SignInForm.copy";
import { PRIVACY_POLICY_COPY, TERMS_OF_SERVICE_COPY } from "@/components/legal";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

afterEach(cleanup);

describe("SignInFormView", () => {
  describe("default state", () => {
    it.each([
      [TERMS_OF_SERVICE_COPY.title, "/terms"],
      [PRIVACY_POLICY_COPY.title, "/privacy"],
    ])("links the %s in a new tab, keeping what was typed", (name, href) => {
      render(
        <SignInFormView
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

    it("renders the form title as a heading", () => {
      render(
        <SignInFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      expect(
        screen.getByRole("heading", { name: SIGN_IN_FORM_COPY.title }),
      ).toBeDefined();
    });

    it("renders the submit button with sign-in label", () => {
      render(
        <SignInFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      expect(
        screen.getByRole("button", { name: SIGN_IN_FORM_COPY.submitButton }),
      ).toBeDefined();
    });

    it("renders the forgot password link", () => {
      render(
        <SignInFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      expect(
        screen.getByText(SIGN_IN_FORM_COPY.forgotPasswordLink),
      ).toBeDefined();
    });

    it("renders the sign-up link", () => {
      render(
        <SignInFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      expect(screen.getByText(SIGN_IN_FORM_COPY.signUpLink)).toBeDefined();
    });
  });

  describe("Google sign-in", () => {
    it("calls onGoogleSignIn when the Google button is clicked", () => {
      const onGoogleSignIn = vi.fn();
      render(
        <SignInFormView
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

  describe("loading state", () => {
    it("renders the loading button label", () => {
      render(
        <SignInFormView
          isLoading={true}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      expect(screen.getByText(SIGN_IN_FORM_COPY.loadingButton)).toBeDefined();
    });

    it("disables the Google button", () => {
      render(
        <SignInFormView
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
      const errorMessage = "Invalid email or password.";
      render(
        <SignInFormView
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
        <SignInFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      fireEvent.submit(
        screen
          .getByRole("button", { name: SIGN_IN_FORM_COPY.submitButton })
          .closest("form")!,
      );
      expect(
        screen.getByText(
          FORM_ERRORS_COPY.requiredField({
            field: SIGN_IN_FORM_COPY.emailLabel,
          }),
        ),
      ).toBeDefined();
    });

    it("shows password required error when password is empty on submit", () => {
      render(
        <SignInFormView
          isLoading={false}
          error={undefined}
          onSubmit={vi.fn()}
          onGoogleSignIn={vi.fn()}
        />,
      );
      const emailInput = screen.getByPlaceholderText(
        SIGN_IN_FORM_COPY.emailPlaceholder,
      );
      fireEvent.change(emailInput, { target: { value: "test@example.com" } });
      fireEvent.submit(emailInput.closest("form")!);
      expect(
        screen.getByText(
          FORM_ERRORS_COPY.requiredField({
            field: SIGN_IN_FORM_COPY.passwordLabel,
          }),
        ),
      ).toBeDefined();
    });

    it("does not call onSubmit when validation fails", () => {
      const onSubmit = vi.fn();
      render(
        <SignInFormView
          isLoading={false}
          error={undefined}
          onSubmit={onSubmit}
          onGoogleSignIn={vi.fn()}
        />,
      );
      fireEvent.submit(
        screen
          .getByRole("button", { name: SIGN_IN_FORM_COPY.submitButton })
          .closest("form")!,
      );
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("calls onSubmit with email and password when form is valid", () => {
      const onSubmit = vi.fn();
      render(
        <SignInFormView
          isLoading={false}
          error={undefined}
          onSubmit={onSubmit}
          onGoogleSignIn={vi.fn()}
        />,
      );
      fireEvent.change(
        screen.getByPlaceholderText(SIGN_IN_FORM_COPY.emailPlaceholder),
        { target: { value: "user@example.com" } },
      );
      fireEvent.change(
        screen.getByPlaceholderText(SIGN_IN_FORM_COPY.passwordPlaceholder),
        { target: { value: "password123" } },
      );
      fireEvent.submit(
        screen
          .getByPlaceholderText(SIGN_IN_FORM_COPY.emailPlaceholder)
          .closest("form")!,
      );
      expect(onSubmit).toHaveBeenCalledWith("user@example.com", "password123");
    });
  });
});
