export const SIGN_IN_FORM_COPY = {
  description: "Sign in to access your account.",
  emailLabel: "Email",
  emailPlaceholder: "you@example.com",
  // Sign-in is turned off only when an account deletion has begun.
  errorAccountBeingDeleted:
    "Your account is being deleted. Try again in a few minutes.",
  errorDefault: "An unexpected error occurred. Please try again.",
  errorEmailInvalid: "Please enter a valid email address.",
  errorInvalidCredential:
    "The email address or password is incorrect. Please try again.",
  errorTooManyRequests: "Too many failed attempts. Please try again later.",
  forgotPasswordLink: "Forgot password?",
  loadingButton: "Signing in…",
  passwordLabel: "Password",
  passwordPlaceholder: "••••••••",
  signUpLink: "Sign up",
  signUpPrompt: "Don't have an account?",
  submitButton: "Sign in",
  title: "Sign in",
} as const;
