"use client";

import { adminClient, magicLinkClient, twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import { ac, accessRoles } from "./access-control";

export const authClient = createAuthClient({
  plugins: [
    magicLinkClient(),
    // Only staff have 2FA; the admin login form routes to /admin/2fa itself.
    twoFactorClient(),
    adminClient({ ac, roles: accessRoles }),
  ],
});
