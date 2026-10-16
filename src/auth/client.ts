import { adminClient } from "better-auth/client/plugins";
// Imported only so tsc can name these in the emitted authClient type (TS2883 otherwise).
import type { AccessControl, Role } from "better-auth/plugins/access";
import { createAuthClient } from "better-auth/react";

export type { AccessControl, Role };

/**
 * Browser-side Better Auth client. Every zone is on the same origin as /api/auth (the gateway routes it to
 * auth-service), so no baseURL is needed. Mutations (sign in/up/out, password reset, profile updates) go through this
 * client from the browser, which sends a valid Origin header for Better Auth's CSRF check.
 */
export const authClient = createAuthClient({
  plugins: [adminClient()],
});

export const useSession = authClient.useSession;

/** Maps Better Auth error codes to the copy the NextShop design uses. */
export function authErrorMessage(error: { code?: string; message?: string } | null | undefined) {
  switch (error?.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That email and password don't match. Try again or reset your password.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "There's already an account with that email. Sign in instead.";
    case "PASSWORD_TOO_SHORT":
      return "Use a password of at least 8 characters.";
    case "NOT_INVITED":
    case "not_invited":
      return "NextShop is invite-only right now. Ask the shop owner to add your email.";
    case "ACCOUNT_NOT_LINKED":
    case "account_not_linked":
      return "That email uses a password — sign in with email instead.";
    case "BANNED_USER":
      return "This account has been suspended.";
    default:
      return error?.message || "Something went wrong. Please try again.";
  }
}
