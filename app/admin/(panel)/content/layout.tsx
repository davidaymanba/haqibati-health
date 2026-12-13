import { getTranslations } from "next-intl/server";

import { ContentNav } from "@/components/admin/content/content-nav";
import { PageHeader } from "@/components/admin/ui/primitives";

export default async function ContentLayout({ children }: LayoutProps<"/admin/content">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader title={t("nav.content")} description={t("content.subtitle")} />
      <ContentNav />
      {children}
    </>
  );
}
