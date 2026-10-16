// Better Auth's admin plugin stores roles as a comma-separated string ("admin,user"), so compare per role rather than
// with `role === "admin"`. auth-service passes the same list to admin({ adminRoles }).

export const ADMIN_ROLES = ["admin"] as const;

export function hasAdminRole(role: string | null | undefined) {
  if (!role) return false;
  return role
    .split(",")
    .map((part) => part.trim())
    .some((part) => (ADMIN_ROLES as readonly string[]).includes(part));
}
