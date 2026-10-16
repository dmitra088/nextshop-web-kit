import { describe, expect, it } from "vitest";
import { ADMIN_ROLES, hasAdminRole } from "../src/auth/roles.js";

describe("hasAdminRole", () => {
  it("accepts the admin role alone or in Better Auth's comma-separated list", () => {
    expect(ADMIN_ROLES).toContain("admin");
    expect(hasAdminRole("admin")).toBe(true);
    expect(hasAdminRole("user,admin")).toBe(true);
    expect(hasAdminRole("admin,user")).toBe(true);
    expect(hasAdminRole(" user , admin ")).toBe(true);
  });

  it("rejects every other role, including look-alikes", () => {
    expect(hasAdminRole("user")).toBe(false);
    expect(hasAdminRole("user,editor")).toBe(false);
    expect(hasAdminRole("administrator")).toBe(false);
    expect(hasAdminRole("superadmin")).toBe(false);
    expect(hasAdminRole("Admin")).toBe(false);
  });

  it("rejects a missing role", () => {
    expect(hasAdminRole("")).toBe(false);
    expect(hasAdminRole(",")).toBe(false);
    expect(hasAdminRole(null)).toBe(false);
    expect(hasAdminRole(undefined)).toBe(false);
  });
});
