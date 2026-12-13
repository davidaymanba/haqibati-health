import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { HeroEditor, RichBlockEditor } from "@/components/admin/content/pages-editor";
import { Card, Skeleton } from "@/components/admin/ui/primitives";
import type { TiptapDoc } from "@/db/schema/catalog";
import { HERO_KEY } from "@/lib/admin/content";
import { formatDateTime } from "@/lib/admin/format";
import { contentBlocksForEdit } from "@/lib/admin/queries/content";
import { requireStaff } from "@/lib/auth/guards";
import { type HeroText, RICH_BLOCKS } from "@/lib/validation/admin/content";

async function heroDefaults(locale: "ar" | "en") {
  const t = await getTranslations({ locale, namespace: "Home.hero" });
  return { eyebrow: t("eyebrow"), title: t("title"), body: t("body") };
}

async function Pages() {
  await requireStaff({ permission: "content:manage" });
  await connection();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const [blocks, ar, en] = await Promise.all([
    contentBlocksForEdit(),
    heroDefaults("ar"),
    heroDefaults("en"),
  ]);
  const hero = blocks.get(HERO_KEY);
  const updated = (key: string) => {
    const b = blocks.get(key);
    return b
      ? t("content.updated", { when: formatDateTime(b.updatedAt), by: b.updatedBy ?? "—" })
      : undefined;
  };
  return (
    <div className="space-y-4">
      <Card title={t("content.hero.title")}>
        <HeroEditor
          initial={{
            ar: (hero?.valueAr as HeroText | null) ?? null,
            en: (hero?.valueEn as HeroText | null) ?? null,
          }}
          defaults={{ ar, en }}
        />
      </Card>
      {RICH_BLOCKS.map((key) => {
        const b = blocks.get(key);
        const page = key.split(".")[1] as "terms" | "privacy" | "refund";
        return (
          <Card key={key} title={t(`content.legal.${page}`)}>
            {updated(key) ? (
              <p className="mb-3 text-xs text-muted">{updated(key)}</p>
            ) : (
              <p className="mb-3 text-xs text-warn-amber">{t("content.notSet")}</p>
            )}
            <RichBlockEditor
              blockKey={key}
              initial={{
                ar: (b?.valueAr as TiptapDoc | null) ?? null,
                en: (b?.valueEn as TiptapDoc | null) ?? null,
              }}
            />
          </Card>
        );
      })}
    </div>
  );
}

export default function ContentPagesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Pages />
    </Suspense>
  );
}
