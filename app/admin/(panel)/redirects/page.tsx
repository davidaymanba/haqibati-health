import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import {
  NewRedirectButton,
  RedirectRowActions,
} from "@/components/admin/marketing/redirect-editor";
import { FilterBar, Pagination } from "@/components/admin/tables/list-controls";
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
import { formatNumber } from "@/lib/admin/format";
import { firstValues } from "@/lib/admin/pagination";
import { listRedirects } from "@/lib/admin/queries/marketing";
import { requireStaff } from "@/lib/auth/guards";

async function Redirects({ searchParams }: PageProps<"/admin/redirects">) {
  await requireStaff({ permission: "redirects:manage" });
  await connection();
  const raw = await searchParams;
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const { rows, total, params } = await listRedirects(raw);
  return (
    <>
      <FilterBar q={params.q} resetHref="/admin/redirects" />
      {rows.length === 0 ? (
        <EmptyState title={t("redirects.empty")} />
      ) : (
        <Table label={t("nav.redirects")}>
          <thead>
            <tr>
              <Th>{t("redirects.from")}</Th>
              <Th>{t("redirects.to")}</Th>
              <Th>{t("redirects.code")}</Th>
              <Th>{t("redirects.hits")}</Th>
              <Th>
                <span className="sr-only">{t("redirects.actions")}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <Td className="max-w-xs break-all">
                  <Mono>{r.fromPath}</Mono>
                </Td>
                <Td className="max-w-xs break-all">
                  <Mono>{r.toPath}</Mono>
                </Td>
                <Td>
                  <Badge tone={r.code === 301 || r.code === 308 ? "green" : "amber"}>
                    {formatNumber(r.code)}
                  </Badge>
                </Td>
                <Td>{formatNumber(r.hits)}</Td>
                <Td>
                  <RedirectRowActions
                    row={{ id: r.id, fromPath: r.fromPath, toPath: r.toPath, code: r.code }}
                  />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination
        page={params.page}
        total={total}
        basePath="/admin/redirects"
        params={firstValues(raw)}
      />
    </>
  );
}

export default async function RedirectsPage(props: PageProps<"/admin/redirects">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader
        title={t("nav.redirects")}
        description={t("redirects.subtitle")}
        actions={<NewRedirectButton />}
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Redirects {...props} />
      </Suspense>
    </>
  );
}
