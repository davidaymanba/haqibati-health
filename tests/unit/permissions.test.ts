import { describe, expect, it } from "vitest";

import { can, PERMISSIONS, type Permission } from "@/lib/auth/permissions";
import { isStaff, parseRole, requires2fa, ROLES, type Role } from "@/lib/auth/roles";

// The expected matrix, written out by hand from PROJECT_BRIEF §8 (not derived from the code).
const EXPECTED: Record<Role, Permission[]> = {
  owner: [...PERMISSIONS],
  admin: PERMISSIONS.filter((p) => p !== "team:manage" && p !== "payments:manage"),
  editor: ["dashboard:view", "products:manage", "categories:manage", "content:manage"],
  customer: [],
};

describe("permission matrix (§8)", () => {
  for (const role of ROLES) {
    for (const permission of PERMISSIONS) {
      const expected = EXPECTED[role].includes(permission);
      it(`${role} ${expected ? "can" : "cannot"} ${permission}`, () => {
        expect(can(role, permission)).toBe(expected);
      });
    }
  }

  it("editor never sees orders or customer data", () => {
    expect(can("editor", "orders:manage")).toBe(false);
    expect(can("editor", "customers:manage")).toBe(false);
    expect(can("editor", "leads:view")).toBe(false);
  });

  it("only the owner manages the team and payment settings", () => {
    expect(ROLES.filter((r) => can(r, "team:manage"))).toEqual(["owner"]);
    expect(ROLES.filter((r) => can(r, "payments:manage"))).toEqual(["owner"]);
  });
});

describe("roles", () => {
  it("parses unknown or empty roles as customer", () => {
    expect(parseRole(null)).toBe("customer");
    expect(parseRole("")).toBe("customer");
    expect(parseRole("superuser")).toBe("customer");
    expect(parseRole("admin")).toBe("admin");
    expect(parseRole("owner,admin")).toBe("owner");
  });

  it("every staff role requires 2FA; customers do not", () => {
    for (const role of ROLES) expect(requires2fa(role)).toBe(isStaff(role));
  });
});
