import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { SiteFaqsEditor } from "@/components/admin/content/site-faqs-editor";
import { Card, cx, Skeleton } from "@/components/admin/ui/primitives";
import { formatNumber } from "@/lib/admin/format";
import { firstValues } from "@/lib/admin/pagination";
import { faqsForEdit } from "@/lib/admin/queries/content";
import { requireStaff } from "@/lib/auth/guards";
import { FAQ_PAGES } from "@/lib/validation/admin/content";

async function Faqs({ searchParams }: PageProps<"/admin/content/faqs">) {
  await requireStaff({ permission: "content:manage" });
  await connection();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const raw = firstValues(await searchParams);
  const page = FAQ_PAGES.find((p) => p === raw.page) ?? "home";
  const all = await faqsForEdit();
  const list = all.filter((f) => f.page === page);
  return (
    <div className="space-y-4">
      <nav aria-label={t("content.faqPages")} className="flex flex-wrap gap-2">
        {FAQ_PAGES.map((p) => (
          <Link
            key={p}
            href={`/admin/content/faqs?page=${p}`}
            aria-current={p === page ? "page" : undefined}
            className={cx(
              "rounded-full border px-3 py-1 text-sm",
              p === page
                ? "border-vital-green bg-vital-green/10 font-bold"
                : "border-line text-muted hover:text-foreground",
            )}
          >
            {t(`content.pages.${p}`)} ({formatNumber(all.filter((f) => f.page === p).length)})
          </Link>
        ))}
      </nav>
      <Card title={t("content.faqsFor", { page: t(`content.pages.${page}`) })}>
        <SiteFaqsEditor
          key={page}
          page={page}
          initial={list.map((f) => ({
            qAr: f.qAr,
            qEn: f.qEn ?? "",
            aAr: f.aAr,
            aEn: f.aEn ?? "",
            isPublished: f.isPublished,
          }))}
        />
      </Card>
    </div>
  );
}

export default function FaqsPage(props: PageProps<"/admin/content/faqs">) {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <Faqs {...props} />
    </Suspense>
  );
}
