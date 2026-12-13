import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import {
  InviteForm,
  MemberControls,
  RevokeInviteButton,
} from "@/components/admin/team/team-controls";
import {
  Badge,
  Card,
  Mono,
  PageHeader,
  Skeleton,
  Table,
  Td,
  Th,
} from "@/components/admin/ui/primitives";
import { formatDateTime } from "@/lib/admin/format";
import { listTeam } from "@/lib/admin/queries/team";
import { requireStaff } from "@/lib/auth/guards";
import { parseRole } from "@/lib/auth/roles";

async function Team() {
  const { session } = await requireStaff({ permission: "team:manage" });
  await connection();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const { members, invites } = await listTeam();
  return (
    <div className="space-y-4">
      <Card title={t("team.inviteTitle")}>
        <p className="mb-3 text-sm text-muted">{t("team.inviteHint")}</p>
        <InviteForm />
        {invites.length > 0 ? (
          <ul className="mt-4 divide-y divide-line text-sm">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span>
                  <Mono>{i.email}</Mono> · {t(`roles.${parseRole(i.role) as "admin"}`)}
                  <span className="block text-xs text-muted">
                    {i.expired
                      ? t("team.inviteExpired")
                      : t("team.inviteUntil", { when: formatDateTime(i.expiresAt) })}
                  </span>
                </span>
                <RevokeInviteButton id={i.id} email={i.email} />
              </li>
            ))}
          </ul>
        ) : null}
      </Card>
      <Table label={t("nav.team")}>
        <thead>
          <tr>
            <Th>{t("team.member")}</Th>
            <Th>{t("team.role")}</Th>
            <Th>{t("team.security")}</Th>
            <Th>{t("team.lastSeen")}</Th>
            <Th>
              <span className="sr-only">{t("team.actions")}</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {members.map((m) => {
            const role = parseRole(m.role) as "owner" | "admin" | "editor";
            return (
              <tr key={m.id}>
                <Td>
                  <span className="font-medium">{m.name}</span>
                  <Mono className="block text-xs text-muted">{m.email}</Mono>
                </Td>
                <Td>
                  <Badge tone={role === "owner" ? "red" : role === "admin" ? "blue" : "neutral"}>
                    {t(`roles.${role}`)}
                  </Badge>
                </Td>
                <Td>
                  {m.banned ? (
                    <Badge tone="red">{t("team.suspendedBadge")}</Badge>
                  ) : m.twoFactorEnabled ? (
                    <Badge tone="green">{t("team.twoFactorOn")}</Badge>
                  ) : (
                    <Badge tone="amber">{t("team.twoFactorOff")}</Badge>
                  )}
                </Td>
                <Td className="text-muted">{formatDateTime(m.lastSeen)}</Td>
                <Td>
                  <MemberControls
                    userId={m.id}
                    name={m.name}
                    role={role}
                    banned={Boolean(m.banned)}
                    isSelf={m.id === session.user.id}
                  />
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
}

export default async function TeamPage() {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader title={t("nav.team")} description={t("team.subtitle")} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Team />
      </Suspense>
    </>
  );
}
