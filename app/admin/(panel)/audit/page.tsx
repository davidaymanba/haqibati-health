import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { FilterBar, FilterSelect, Pagination } from "@/components/admin/tables/list-controls";
import {
  EmptyState,
  Mono,
  PageHeader,
  Skeleton,
  Table,
  Td,
  Th,
} from "@/components/admin/ui/primitives";
import { auditLabel } from "@/lib/admin/audit-label";
import { formatDateTime } from "@/lib/admin/format";
import { firstValues } from "@/lib/admin/pagination";
import { listAudit } from "@/lib/admin/queries/team";
import { requireStaff } from "@/lib/auth/guards";

function DateInput({ name, label, value }: { name: string; label: string; value?: string }) {
  return (
    <label className="text-xs text-muted">
      {label}
      <input
        type="date"
        name={name}
        defaultValue={value}
        className="block rounded-md border border-line bg-surface px-2 py-1.5 text-sm text-foreground"
      />
    </label>
  );
}

/** Diff as readable JSON, cut short so one huge entry cannot flood the page. */
function details(diff: unknown): string | null {
  if (diff === null || diff === undefined) return null;
  const text = JSON.stringify(diff, null, 2);
  return text.length > 3000 ? `${text.slice(0, 3000)}\n…` : text;
}

async function Audit({ searchParams }: PageProps<"/admin/audit">) {
  await requireStaff({ permission: "audit:view" });
  await connection();
  const raw = await searchParams;
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const { rows, total, params, actors, entities } = await listAudit(raw);
  return (
    <>
      <FilterBar q={params.q} resetHref="/admin/audit">
        <FilterSelect
          name="actor"
          label={t("audit.allActors")}
          value={params.actor}
          options={actors.map((a) => ({ value: a.id, label: a.name }))}
        />
        <FilterSelect
          name="entity"
          label={t("audit.allEntities")}
          value={params.entity}
          options={entities.map((e) => {
            const key = `audit.entities.${e}` as never;
            return { value: e, label: t.has(key) ? t(key) : e };
          })}
        />
        <DateInput name="from" label={t("orders.from")} value={params.from} />
        <DateInput name="to" label={t("orders.to")} value={params.to} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState title={t("audit.empty")} />
      ) : (
        <Table label={t("nav.audit")}>
          <thead>
            <tr>
              <Th>{t("audit.when")}</Th>
              <Th>{t("audit.who")}</Th>
              <Th>{t("audit.action")}</Th>
              <Th>{t("audit.target")}</Th>
              <Th>{t("audit.details")}</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const body = details(r.diff);
              return (
                <tr key={r.id} className="align-top">
                  <Td className="whitespace-nowrap text-muted">{formatDateTime(r.createdAt)}</Td>
                  <Td>
                    {r.actorName ?? t("orders.system")}
                    {r.ip ? <Mono className="block text-xs text-muted">{r.ip}</Mono> : null}
                  </Td>
                  <Td>
                    <span className="font-medium">{auditLabel(t, r.action)}</span>
                    <Mono className="block text-xs text-muted">{r.action}</Mono>
                  </Td>
                  <Td className="max-w-48 break-all">
                    {r.entityId ? <Mono className="text-xs">{r.entityId}</Mono> : "—"}
                  </Td>
                  <Td className="max-w-md">
                    {r.reason ? <p className="mb-1">«{r.reason}»</p> : null}
                    {body ? (
                      <details>
                        <summary className="cursor-pointer text-xs text-muted">
                          {t("audit.changes")}
                        </summary>
                        <pre
                          dir="ltr"
                          className="mt-1 max-h-64 overflow-auto rounded bg-surface-2 p-2 text-start text-xs"
                        >
                          {body}
                        </pre>
                      </details>
                    ) : null}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <Pagination
        page={params.page}
        total={total}
        basePath="/admin/audit"
        params={firstValues(raw)}
      />
    </>
  );
}

export default async function AuditPage(props: PageProps<"/admin/audit">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader title={t("nav.audit")} description={t("audit.subtitle")} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Audit {...props} />
      </Suspense>
    </>
  );
}
