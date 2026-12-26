export type SignInError = {
  code?: string;
  message?: string;
  status?: number;
  statusText?: string;
};

export function getSignInErrorMessage(error: SignInError | null | undefined): string {
  const code = (error?.code || "").toUpperCase();
  const message = (error?.message || "").toLowerCase();
  const status = error?.status;

  if (
    status === 429 ||
    code.includes("TOO_MANY") ||
    code.includes("RATE_LIMIT") ||
    message.includes("too many") ||
    message.includes("rate limit")
  ) {
    return "Too many attempts. Please wait a moment and try again.";
  }

  if (code.includes("PENDING") || message.includes("pending approval")) {
    return "Your account is pending approval. Please contact an administrator.";
  }

  if (
    code.includes("INACTIVE") ||
    code.includes("DEACTIVATED") ||
    message.includes("deactivated") ||
    message.includes("inactive")
  ) {
    return "Your account is deactivated. Please contact an administrator.";
  }

  if (
    code.includes("BANNED") ||
    code.includes("DISABLED") ||
    message.includes("banned") ||
    message.includes("disabled")
  ) {
    return "Your account has been disabled. Please contact an administrator.";
  }

  if (
    code.includes("CREDENTIAL_ACCOUNT_NOT_FOUND") ||
    message.includes("credential account") ||
    message.includes("password not set") ||
    message.includes("no password")
  ) {
    return "Password is not set for this account yet. Please contact an administrator.";
  }

  if (
    code === "INVALID_EMAIL_OR_PASSWORD" ||
    code === "INVALID_PASSWORD" ||
    code === "USER_NOT_FOUND" ||
    code.includes("INVALID_CREDENTIAL") ||
    message.includes("invalid email or password") ||
    message.includes("invalid credential") ||
    message.includes("user not found")
  ) {
    return "Incorrect email or password.";
  }

  if (typeof status === "number" && status >= 500) {
    return "Server error while signing in. Please try again in a moment.";
  }

  return "Unable to sign in right now. Please try again.";
}
