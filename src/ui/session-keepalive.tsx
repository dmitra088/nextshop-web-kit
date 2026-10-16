"use client";

import { authClient } from "../auth/client.js";

/**
 * Rendered only for signed-in shoppers. Server code reads the session with `disableRefresh=true`, so this browser-side
 * get-session is what lets Better Auth slide the session and re-issue the cookie before it expires.
 */
export default function SessionKeepAlive() {
  authClient.useSession();
  return null;
}
