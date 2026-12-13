"use server";

import { z } from "zod";

import { adminAction } from "@/lib/admin/action";
import { saveSettings } from "@/lib/admin/settings";
import * as team from "@/lib/admin/team";
import { idField } from "@/lib/validation/admin/common";
import { settingsFormSchema } from "@/lib/validation/admin/settings";
import { inviteSchema, roleChangeSchema, suspendSchema } from "@/lib/validation/admin/team";

export const inviteStaffAction = adminAction("team:manage", inviteSchema, team.inviteStaff);

export const revokeInviteAction = adminAction(
  "team:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => team.revokeInvite(id, ctx),
);

export const changeRoleAction = adminAction("team:manage", roleChangeSchema, team.changeRole);

export const setSuspendedAction = adminAction("team:manage", suspendSchema, team.setSuspended);

export const saveSettingsAction = adminAction("settings:manage", settingsFormSchema, saveSettings);
