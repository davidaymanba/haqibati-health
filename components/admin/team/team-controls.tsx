"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  changeRoleAction,
  inviteStaffAction,
  revokeInviteAction,
  setSuspendedAction,
} from "@/lib/actions/admin/team";

import { SelectField, TextField } from "../ui/fields";
import { Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";

type StaffRole = "owner" | "admin" | "editor";
const STAFF: StaffRole[] = ["editor", "admin", "owner"];

export function InviteForm() {
  const t = useTranslations("Admin");
  const router = useRouter();
  const msg = useValidationMessage();
  const invite = useAdminAction(inviteStaffAction);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("editor");
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void invite.run(
          { email, role },
          {
            success: t("team.invited", { email }),
            onSuccess: () => {
              setEmail("");
              router.refresh();
            },
          },
        );
      }}
    >
      <TextField
        label={t("team.email")}
        type="email"
        dir="ltr"
        required
        className="min-w-60 flex-1"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={msg(invite.fieldErrors.email?.[0])}
      />
      <SelectField
        label={t("team.role")}
        value={role}
        onChange={(e) => setRole(e.target.value as StaffRole)}
        options={STAFF.map((r) => ({ value: r, label: t(`roles.${r}`) }))}
      />
      <Button type="submit" variant="primary" pending={invite.pending}>
        {t("team.sendInvite")}
      </Button>
    </form>
  );
}

export function MemberControls({
  userId,
  name,
  role,
  banned,
  isSelf,
}: {
  userId: string;
  name: string;
  role: StaffRole;
  banned: boolean;
  isSelf: boolean;
}) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const change = useAdminAction(changeRoleAction);
  const suspend = useAdminAction(setSuspendedAction);
  if (isSelf) return <span className="text-xs text-muted">{t("team.you")}</span>;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <label className="text-xs">
        <span className="sr-only">{t("team.roleOf", { name })}</span>
        <select
          value={role}
          disabled={change.pending}
          aria-label={t("team.roleOf", { name })}
          className="rounded-md border border-line bg-surface px-2 py-1.5 text-sm"
          onChange={(e) => {
            const next = e.target.value as StaffRole | "customer";
            const confirmKey = next === "customer" ? "team.removeConfirm" : "team.roleConfirm";
            if (
              !window.confirm(
                t(confirmKey, { name, role: next === "customer" ? "" : t(`roles.${next}`) }),
              )
            ) {
              e.target.value = role;
              return;
            }
            void change.run(
              { userId, role: next },
              { success: t("team.roleChanged"), onSuccess: () => router.refresh() },
            );
          }}
        >
          {STAFF.map((r) => (
            <option key={r} value={r}>
              {t(`roles.${r}`)}
            </option>
          ))}
          <option value="customer">{t("team.removeFromTeam")}</option>
        </select>
      </label>
      <Button
        variant={banned ? "secondary" : "danger"}
        className="px-2.5 py-1 text-xs"
        pending={suspend.pending}
        onClick={() => {
          if (!banned && !window.confirm(t("team.suspendConfirm", { name }))) return;
          void suspend.run(
            { userId, suspended: !banned },
            {
              success: banned ? t("team.reinstated") : t("team.suspended"),
              onSuccess: () => router.refresh(),
            },
          );
        }}
      >
        {banned ? t("team.reinstate") : t("team.suspend")}
        <span className="sr-only"> {name}</span>
      </Button>
    </div>
  );
}

export function RevokeInviteButton({ id, email }: { id: string; email: string }) {
  const t = useTranslations("Admin.team");
  const router = useRouter();
  const revoke = useAdminAction(revokeInviteAction);
  return (
    <Button
      variant="ghost"
      className="px-2.5 py-1 text-xs text-pulse-red"
      pending={revoke.pending}
      onClick={() =>
        revoke.run({ id }, { success: t("revoked"), onSuccess: () => router.refresh() })
      }
    >
      {t("revoke")}
      <span className="sr-only"> {email}</span>
    </Button>
  );
}
