import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal-paths";

export const SIGN_IN_FORM_COPY = {
  description: "Sign in to access your account.",
  emailLabel: "Email",
  emailPlaceholder: "you@example.com",
  // Sign-in is turned off only when an account deletion has begun.
  errorAccountBeingDeleted:
    "Your account is being deleted, so you can't sign in to it.",
  errorDefault: "An unexpected error occurred. Please try again.",
  errorEmailInvalid: "Please enter a valid email address.",
  errorInvalidCredential:
    "The email address or password is incorrect. Please try again.",
  errorTooManyRequests: "Too many failed attempts. Please try again later.",
  forgotPasswordLink: "Forgot password?",
  legalNotice: [
    {
      text: "If you're new, continuing with Google creates an account and you agree to the ",
    },
    { href: TERMS_PATH, text: "Terms of Service" },
    { text: " and " },
    { href: PRIVACY_PATH, text: "Privacy Policy" },
    { text: "." },
  ],
  loadingButton: "Signing in…",
  passwordLabel: "Password",
  passwordPlaceholder: "••••••••",
  signUpLink: "Sign up",
  signUpPrompt: "Don't have an account?",
  submitButton: "Sign in",
  title: "Sign in",
} as const;
