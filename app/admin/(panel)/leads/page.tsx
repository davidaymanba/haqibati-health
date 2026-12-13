import { Download } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { FilterBar, FilterSelect, Pagination } from "@/components/admin/tables/list-controls";
import {
  Badge,
  EmptyState,
  Mono,
  PageHeader,
  Skeleton,
  Table,
  Td,
  Th,
} from "@/components/admin/ui/primitives";
import { formatDateTime, formatNumber } from "@/lib/admin/format";
import { firstValues } from "@/lib/admin/pagination";
import { listLeads } from "@/lib/admin/queries/marketing";
import { requireStaff } from "@/lib/auth/guards";

/** "quiz:bls" → translated family + the detail ("free:jadah-ten" → «مجاني · jadah-ten»). */
function sourceParts(source: string): [string, string | null] {
  const i = source.indexOf(":");
  return i === -1 ? [source, null] : [source.slice(0, i), source.slice(i + 1)];
}

async function Leads({ searchParams }: PageProps<"/admin/leads">) {
  await requireStaff({ permission: "leads:view" });
  await connection();
  const raw = await searchParams;
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const { rows, total, params, sources } = await listLeads(raw);
  const label = (source: string) => {
    const [family, detail] = sourceParts(source);
    const key = `leads.sources.${family}` as never;
    const name = t.has(key) ? t(key) : family;
    return detail ? `${name} · ${detail}` : name;
  };
  const exportQuery = new URLSearchParams({ kind: "leads" });
  if (params.q) exportQuery.set("q", params.q);
  if (params.source) exportQuery.set("source", params.source);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <a
          href={`/api/admin/export?${exportQuery}`}
          className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3.5 py-2 text-sm hover:bg-surface-2"
        >
          <Download aria-hidden className="size-4" />
          {t("leads.exportCsv")}
        </a>
      </div>
      <FilterBar q={params.q} resetHref="/admin/leads">
        <FilterSelect
          name="source"
          label={t("leads.allSources")}
          value={params.source}
          options={sources.map((s) => ({
            value: s.source,
            label: `${label(s.source)} (${formatNumber(s.n)})`,
          }))}
        />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState title={t("leads.empty")} />
      ) : (
        <Table label={t("nav.leads")}>
          <thead>
            <tr>
              <Th>{t("leads.email")}</Th>
              <Th>{t("leads.name")}</Th>
              <Th>{t("leads.source")}</Th>
              <Th>{t("leads.consent")}</Th>
              <Th>{t("leads.date")}</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}>
                <Td>
                  <Mono>{l.email}</Mono>
                  {l.phone ? <Mono className="block text-xs text-muted">{l.phone}</Mono> : null}
                </Td>
                <Td>
                  {l.name ?? "—"}
                  {l.message ? (
                    <details className="mt-1 text-xs text-muted">
                      <summary className="cursor-pointer">{t("leads.message")}</summary>
                      <p className="mt-1 max-w-md whitespace-pre-line">{l.message}</p>
                    </details>
                  ) : null}
                </Td>
                <Td>
                  <Badge tone="blue">{label(l.source)}</Badge>
                  <span className="ms-1 text-xs text-muted">{l.locale === "en" ? "EN" : "AR"}</span>
                </Td>
                <Td>
                  {l.marketingConsent ? (
                    <Badge tone="green">{t("leads.yes")}</Badge>
                  ) : (
                    <span className="text-muted">{t("leads.no")}</span>
                  )}
                </Td>
                <Td className="text-muted">{formatDateTime(l.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination
        page={params.page}
        total={total}
        basePath="/admin/leads"
        params={firstValues(raw)}
      />
    </>
  );
}

export default async function LeadsPage(props: PageProps<"/admin/leads">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader title={t("nav.leads")} description={t("leads.subtitle")} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Leads {...props} />
      </Suspense>
    </>
  );
}
