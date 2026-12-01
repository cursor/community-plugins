/**
 * Why a sign-in did not complete, in our own terms.
 *
 * A failed sign-in comes back on an address that carries the sign-in
 * service's wording. Pages show the messages below instead, and never print
 * text taken from the address: anyone can write an address.
 */
export type SignInError =
  | "several_accounts"
  | "cancelled"
  | "expired"
  | "unverified_email"
  | "failed";

export const SIGN_IN_ERROR_MESSAGES: Record<
  SignInError,
  { title: string; detail?: string }
> = {
  several_accounts: {
    title: "We couldn't tell which account is yours",
    detail:
      "The email addresses on that account match more than one account here. Sign in the way you did before.",
  },
  cancelled: {
    title: "Sign-in was cancelled",
  },
  expired: {
    title: "That sign-in attempt expired",
    detail:
      "It took too long or was opened in another browser. Please sign in again.",
  },
  unverified_email: {
    title: "That email address isn't verified",
    detail:
      "Verify the email address on your GitHub or Google account, then sign in again.",
  },
  failed: {
    title: "Sign-in didn't work",
    detail: "Please try again, or use the other sign-in method.",
  },
};

export function isSignInError(value: string | null): value is SignInError {
  return value !== null && Object.keys(SIGN_IN_ERROR_MESSAGES).includes(value);
}

/** The parameters the sign-in service adds to an address when a sign-in fails. */
export const SERVICE_ERROR_PARAMS = [
  "error",
  "error_code",
  "error_description",
] as const;

/** A sign-in that was started too long ago, twice, or in another browser. */
const EXPIRED_CODES = new Set([
  "bad_oauth_state",
  "bad_oauth_callback",
  "flow_state_expired",
  "flow_state_not_found",
  "bad_code_verifier",
  "pkce_code_verifier_not_found",
]);

/**
 * Reads the error the sign-in service adds to an address when a sign-in fails:
 * `error` with `error_code` and/or `error_description`, in the query and
 * repeated in the fragment. Returns null when the parameters carry no such
 * error, so a page's own `?error=` is left alone.
 */
export function signInErrorFrom(params: URLSearchParams): SignInError | null {
  if (
    !params.has("error") ||
    !(params.has("error_code") || params.has("error_description"))
  ) {
    return null;
  }

  const code = params.get("error_code");
  const description = params.get("error_description") ?? "";

  // The provider's email addresses belong to more than one account here. The
  // service reports it as an unexpected failure, with only this text to tell.
  if (/multiple accounts with the same email address/i.test(description)) {
    return "several_accounts";
  }
  if (code === "provider_email_needs_verification") return "unverified_email";
  if (code && EXPIRED_CODES.has(code)) return "expired";
  // The provider's own refusal comes without a code: the person pressed Cancel.
  if (!code && params.get("error") === "access_denied") return "cancelled";
  return "failed";
}

/** The same, for the error the one-time code's exchange returns. */
export function signInErrorFromExchange(error: { code?: string }): SignInError {
  return error.code && EXPIRED_CODES.has(error.code) ? "expired" : "failed";
}
