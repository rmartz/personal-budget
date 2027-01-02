import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal-paths";

export const SIGN_UP_FORM_COPY = {
  confirmPasswordLabel: "Confirm password",
  confirmPasswordPlaceholder: "••••••••",
  description: "Enter your details to create a new account.",
  emailLabel: "Email",
  emailPlaceholder: "you@example.com",
  errorDefault: "An unexpected error occurred. Please try again.",
  errorEmailAlreadyInUse: "An account with this email address already exists.",
  errorEmailInvalid: "Please enter a valid email address.",
  errorInvalidEmail: "The email address is not valid.",
  errorOperationNotAllowed:
    "Email/password sign-up is not enabled. Please contact support.",
  errorPasswordMismatch: "Passwords do not match.",
  errorPasswordTooShort: "Password must be at least 8 characters.",
  errorWeakPassword: "Password is too weak. Please choose a stronger password.",
  legalNotice: [
    { text: "By creating an account you agree to the " },
    { href: TERMS_PATH, text: "Terms of Service" },
    { text: " and " },
    { href: PRIVACY_PATH, text: "Privacy Policy" },
    { text: "." },
  ],
  loadingButton: "Creating account…",
  passwordLabel: "Password",
  passwordPlaceholder: "••••••••",
  signInLink: "Sign in",
  signInPrompt: "Already have an account?",
  submitButton: "Create account",
  title: "Create an account",
} as const;
