import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

/**
 * Permissions for Better Auth's own admin endpoints (list users, ban, set role, …).
 * App-level permissions live in ./permissions.ts.
 */
export const ac = createAccessControl(defaultStatements);

export const accessRoles = {
  // Only the owner manages the team (set-role) and can impersonate admins.
  owner: ac.newRole({
    user: [...adminAc.statements.user, "impersonate-admins"],
    session: [...adminAc.statements.session],
  }),
  admin: ac.newRole({
    user: ["list", "get", "ban", "update", "set-email"],
    session: ["list", "revoke"],
  }),
  editor: ac.newRole({ user: [], session: [] }),
  customer: ac.newRole({ user: [], session: [] }),
};
